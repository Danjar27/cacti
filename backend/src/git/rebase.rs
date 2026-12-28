use crate::git::log::{Commit, LOG_FORMAT, parse_log};
use crate::git::{ConsoleLog, run_git, run_git_env};
use serde::{Deserialize, Serialize};
use std::fmt::Write as _;
use std::path::Path;
use ts_rs::TS;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub enum RebaseAction {
    Pick,
    Reword,
    Edit,
    Squash,
    Fixup,
    Drop,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct RebaseStep {
    pub action: RebaseAction,
    pub hash: String,
    /// New message for `Reword`.
    pub message: Option<String>,
}

/// `from^` as a revision range start, or None when `from` is a root commit.
fn base_of(repo: &Path, from: &str, c: &ConsoleLog) -> Option<String> {
    let parent = format!("{from}^");
    run_git(repo, &["rev-parse", "-q", "--verify", &parent], c)
        .ok()
        .map(|o| o.stdout.trim().to_string())
}

/// Commits from `from` (inclusive) to HEAD, oldest first.
pub fn rebase_plan(repo: &Path, from: &str, c: &ConsoleLog) -> Result<Vec<Commit>, String> {
    if run_git(repo, &["merge-base", "--is-ancestor", from, "HEAD"], c).is_err() {
        return Err("That commit is not part of the current branch".into());
    }
    let range = match base_of(repo, from, c) {
        Some(b) => format!("{b}..HEAD"),
        None => "HEAD".into(),
    };
    let merges = run_git(repo, &["rev-list", "--merges", &range], c)?.stdout;
    if !merges.trim().is_empty() {
        return Err("Interactive rebase across merge commits isn't supported yet".into());
    }
    let out = run_git(
        repo,
        &["log", "--reverse", "--decorate=full", LOG_FORMAT, &range],
        c,
    )?;
    Ok(parse_log(&out.stdout))
}

fn shell_quote(p: &Path) -> String {
    format!("'{}'", p.to_string_lossy().replace('\'', r"'\''"))
}

/// Runs `git rebase -i` from `from`'s parent with `steps` as the todo list.
/// `work` is a scratch directory for the todo and reword messages.
pub fn rebase_start(
    repo: &Path,
    from: &str,
    steps: &[RebaseStep],
    work: &Path,
    c: &ConsoleLog,
) -> Result<(), String> {
    match steps.iter().find(|s| s.action != RebaseAction::Drop) {
        Some(s) if matches!(s.action, RebaseAction::Squash | RebaseAction::Fixup) => {
            return Err("The first commit can't be squashed or fixed up".into());
        }
        _ => {}
    }
    std::fs::create_dir_all(work).map_err(|e| e.to_string())?;
    let mut todo = String::new();
    for (i, s) in steps.iter().enumerate() {
        let verb = match s.action {
            RebaseAction::Pick | RebaseAction::Reword => "pick",
            RebaseAction::Edit => "edit",
            RebaseAction::Squash => "squash",
            RebaseAction::Fixup => "fixup",
            RebaseAction::Drop => "drop",
        };
        writeln!(todo, "{verb} {}", s.hash).map_err(|e| e.to_string())?;
        if s.action == RebaseAction::Reword {
            let msg = s.message.as_deref().unwrap_or("").trim();
            if msg.is_empty() {
                return Err("A reworded commit needs a message".into());
            }
            let f = work.join(format!("reword-{i}.txt"));
            std::fs::write(&f, msg).map_err(|e| e.to_string())?;
            writeln!(
                todo,
                "exec git commit --amend --allow-empty -q -F {}",
                shell_quote(&f)
            )
            .map_err(|e| e.to_string())?;
        }
    }
    let todo_file = work.join("todo.txt");
    std::fs::write(&todo_file, todo).map_err(|e| e.to_string())?;
    let seq_editor = format!("cp {}", shell_quote(&todo_file));
    let base = base_of(repo, from, c);
    let mut args = vec!["rebase", "-i"];
    match &base {
        Some(b) => args.push(b),
        None => args.push("--root"),
    }
    run_git_env(
        repo,
        &args,
        &[("GIT_SEQUENCE_EDITOR", &seq_editor), ("GIT_EDITOR", "true")],
        c,
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::test_support::TempRepo;

    fn setup() -> (TempRepo, Vec<String>) {
        let repo = TempRepo::new();
        repo.commit("base.txt", "b", "base");
        let hs = (1..=4)
            .map(|i| repo.commit(&format!("f{i}.txt"), "x", &format!("c{i}")))
            .collect();
        (repo, hs)
    }

    fn step(action: RebaseAction, hash: &str, message: Option<&str>) -> RebaseStep {
        RebaseStep {
            action,
            hash: hash.into(),
            message: message.map(String::from),
        }
    }

    #[test]
    fn plan_lists_from_commit_oldest_first() {
        let (repo, hs) = setup();
        let plan = rebase_plan(repo.path(), &hs[0], &ConsoleLog::default()).unwrap();
        assert_eq!(
            plan.iter().map(|c| c.subject.as_str()).collect::<Vec<_>>(),
            ["c1", "c2", "c3", "c4"]
        );
    }

    #[test]
    fn plan_rejects_commit_not_on_branch() {
        let (repo, _) = setup();
        repo.git(&["switch", "-q", "-c", "side", "HEAD~2"]);
        let other = repo.commit("s.txt", "s", "side");
        repo.git(&["switch", "-q", "main"]);
        let err = rebase_plan(repo.path(), &other, &ConsoleLog::default()).unwrap_err();
        assert_eq!(err, "That commit is not part of the current branch");
    }

    #[test]
    fn reorder_reword_fixup_drop() {
        let (repo, hs) = setup();
        let dir = tempfile::TempDir::new().unwrap();
        let steps = vec![
            step(RebaseAction::Pick, &hs[0], None),
            step(RebaseAction::Reword, &hs[1], Some("renamed\n\nwith body")),
            step(RebaseAction::Fixup, &hs[3], None),
            step(RebaseAction::Drop, &hs[2], None),
        ];
        rebase_start(
            repo.path(),
            &hs[0],
            &steps,
            dir.path(),
            &ConsoleLog::default(),
        )
        .unwrap();
        assert_eq!(
            repo.git(&["log", "--format=%s"]).trim(),
            "renamed\nc1\nbase"
        );
        assert_eq!(repo.git(&["log", "-1", "--format=%b"]).trim(), "with body");
        assert!(repo.path().join("f4.txt").exists());
        assert!(!repo.path().join("f3.txt").exists());
    }

    #[test]
    fn squash_keeps_both_messages() {
        let (repo, hs) = setup();
        let dir = tempfile::TempDir::new().unwrap();
        let steps: Vec<_> = vec![
            step(RebaseAction::Pick, &hs[2], None),
            step(RebaseAction::Squash, &hs[3], None),
        ];
        rebase_start(
            repo.path(),
            &hs[2],
            &steps,
            dir.path(),
            &ConsoleLog::default(),
        )
        .unwrap();
        assert_eq!(repo.git(&["rev-list", "--count", "HEAD"]).trim(), "4");
        let msg = repo.git(&["log", "-1", "--format=%B"]);
        assert!(msg.contains("c3") && msg.contains("c4"), "{msg}");
    }

    #[test]
    fn rebase_from_root_commit() {
        let (repo, _) = setup();
        let root = repo
            .git(&["rev-list", "--max-parents=0", "HEAD"])
            .trim()
            .to_string();
        let plan = rebase_plan(repo.path(), &root, &ConsoleLog::default()).unwrap();
        let mut steps: Vec<_> = plan
            .iter()
            .map(|c| step(RebaseAction::Pick, &c.hash, None))
            .collect();
        steps[1].action = RebaseAction::Drop;
        let dir = tempfile::TempDir::new().unwrap();
        rebase_start(
            repo.path(),
            &root,
            &steps,
            dir.path(),
            &ConsoleLog::default(),
        )
        .unwrap();
        assert_eq!(repo.git(&["log", "--format=%s"]).trim(), "c4\nc3\nc2\nbase");
    }

    #[test]
    fn first_step_cannot_squash() {
        let (repo, hs) = setup();
        let dir = tempfile::TempDir::new().unwrap();
        let err = rebase_start(
            repo.path(),
            &hs[0],
            &[step(RebaseAction::Squash, &hs[0], None)],
            dir.path(),
            &ConsoleLog::default(),
        )
        .unwrap_err();
        assert_eq!(err, "The first commit can't be squashed or fixed up");
    }
}
