use crate::git::{ConsoleLog, run_git, run_git_env};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use ts_rs::TS;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub enum ResetMode {
    Soft,
    Mixed,
    Hard,
}

/// Every repository-changing operation the UI can request.
#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[serde(tag = "type")]
#[ts(export, export_to = "../../frontend/bindings/")]
pub enum Action {
    Checkout {
        name: String,
    },
    CheckoutRemote {
        name: String,
    },
    CheckoutCommit {
        hash: String,
    },
    CreateBranch {
        name: String,
        start: String,
        checkout: bool,
    },
    RenameBranch {
        old: String,
        new: String,
    },
    DeleteBranch {
        name: String,
        force: bool,
    },
    DeleteRemoteBranch {
        name: String,
    },
    Merge {
        name: String,
    },
    Rebase {
        onto: String,
    },
    CherryPick {
        hash: String,
    },
    Revert {
        hash: String,
    },
    Reset {
        hash: String,
        mode: ResetMode,
    },
    CreateTag {
        name: String,
        hash: String,
    },
    DeleteTag {
        name: String,
    },
    UndoCommit,
    Fetch,
    Pull,
    /// Fast-forwards a branch that is not checked out to its upstream.
    PullBranch {
        name: String,
        upstream: String,
    },
    Push {
        force: bool,
    },
    WorktreeAdd {
        path: String,
        branch: String,
        new_branch: bool,
    },
    WorktreeRemove {
        path: String,
        force: bool,
    },
    WorktreePrune,
    StashPush {
        message: String,
        include_untracked: bool,
        /// Only these files; empty stashes everything.
        paths: Vec<String>,
    },
    StashApply {
        index: u32,
    },
    StashPop {
        index: u32,
    },
    StashDrop {
        index: u32,
    },
    StashBranch {
        index: u32,
        name: String,
    },
    StashApplyFile {
        hash: String,
        path: String,
        untracked: bool,
    },
    OpContinue,
    OpAbort,
    OpSkip,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub enum RepoOp {
    Merge,
    Rebase,
    CherryPick,
    Revert,
}

/// The multi-step operation in progress (stopped on a conflict or an `edit`), if any.
pub fn current_op(repo: &Path, c: &ConsoleLog) -> Result<Option<RepoOp>, String> {
    let dir = PathBuf::from(
        run_git(repo, &["rev-parse", "--absolute-git-dir"], c)?
            .stdout
            .trim(),
    );
    Ok(
        if dir.join("rebase-merge").exists() || dir.join("rebase-apply").exists() {
            Some(RepoOp::Rebase)
        } else if dir.join("MERGE_HEAD").exists() {
            Some(RepoOp::Merge)
        } else if dir.join("CHERRY_PICK_HEAD").exists() {
            Some(RepoOp::CherryPick)
        } else if dir.join("REVERT_HEAD").exists() {
            Some(RepoOp::Revert)
        } else {
            None
        },
    )
}

fn op_verb(op: RepoOp) -> &'static str {
    match op {
        RepoOp::Merge => "merge",
        RepoOp::Rebase => "rebase",
        RepoOp::CherryPick => "cherry-pick",
        RepoOp::Revert => "revert",
    }
}

fn split_remote(name: &str) -> (&str, &str) {
    name.split_once('/').unwrap_or(("origin", name))
}

fn s(v: &[&str]) -> Vec<String> {
    v.iter().map(std::string::ToString::to_string).collect()
}

/// The git arguments for `a`. Push and Op* look at repository state to decide.
pub fn action_args(repo: &Path, a: &Action, c: &ConsoleLog) -> Result<Vec<String>, String> {
    use Action::{
        Checkout, CheckoutCommit, CheckoutRemote, CherryPick, CreateBranch, CreateTag,
        DeleteBranch, DeleteRemoteBranch, DeleteTag, Fetch, Merge, OpAbort, OpContinue, OpSkip,
        Pull, PullBranch, Push, Rebase, RenameBranch, Reset, Revert, StashApply, StashApplyFile,
        StashBranch, StashDrop, StashPop, StashPush, UndoCommit, WorktreeAdd, WorktreePrune,
        WorktreeRemove,
    };
    Ok(match a {
        Checkout { name } => s(&["switch", name]),
        CheckoutRemote { name } => s(&["switch", "--track", name]),
        CheckoutCommit { hash } => s(&["switch", "--detach", hash]),
        CreateBranch {
            name,
            start,
            checkout: true,
        } => s(&["switch", "-c", name, start]),
        CreateBranch {
            name,
            start,
            checkout: false,
        } => s(&["branch", name, start]),
        RenameBranch { old, new } => s(&["branch", "-m", old, new]),
        DeleteBranch { name, force } => s(&["branch", if *force { "-D" } else { "-d" }, name]),
        DeleteRemoteBranch { name } => {
            let (remote, branch) = split_remote(name);
            s(&["push", remote, "--delete", branch])
        }
        Merge { name } => s(&["merge", "--no-edit", name]),
        Rebase { onto } => s(&["rebase", onto]),
        CherryPick { hash } => s(&["cherry-pick", hash]),
        Revert { hash } => s(&["revert", "--no-edit", hash]),
        Reset { hash, mode } => {
            let m = match mode {
                ResetMode::Soft => "--soft",
                ResetMode::Mixed => "--mixed",
                ResetMode::Hard => "--hard",
            };
            s(&["reset", m, hash])
        }
        CreateTag { name, hash } => s(&["tag", name, hash]),
        DeleteTag { name } => s(&["tag", "-d", name]),
        UndoCommit => s(&["reset", "--soft", "HEAD~1"]),
        Fetch => s(&["fetch", "--all", "--prune"]),
        Pull => s(&["pull", "--no-edit"]),
        PullBranch { name, upstream } => {
            let (remote, branch) = split_remote(upstream);
            s(&["fetch", remote, &format!("{branch}:{name}")])
        }
        Push { force } => {
            if run_git(repo, &["rev-parse", "-q", "--verify", "@{u}"], c).is_ok() {
                if *force {
                    s(&["push", "--force-with-lease"])
                } else {
                    s(&["push"])
                }
            } else {
                let remotes = run_git(repo, &["remote"], c)?.stdout;
                let remote = if remotes.lines().any(|r| r == "origin") {
                    "origin"
                } else {
                    remotes
                        .lines()
                        .next()
                        .ok_or("No remote configured for this repository")?
                };
                s(&["push", "-u", remote, "HEAD"])
            }
        }
        WorktreeAdd {
            path,
            branch,
            new_branch: true,
        } => s(&["worktree", "add", "-b", branch, path]),
        WorktreeAdd {
            path,
            branch,
            new_branch: false,
        } => s(&["worktree", "add", path, branch]),
        WorktreeRemove { path, force } => {
            if *force {
                s(&["worktree", "remove", "--force", path])
            } else {
                s(&["worktree", "remove", path])
            }
        }
        WorktreePrune => s(&["worktree", "prune"]),
        StashPush {
            message,
            include_untracked,
            paths,
        } => {
            let mut v = s(&["stash", "push"]);
            if *include_untracked {
                v.push("-u".into());
            }
            if !message.trim().is_empty() {
                v.extend(s(&["-m", message.trim()]));
            }
            if !paths.is_empty() {
                v.push("--".into());
                v.extend(paths.iter().cloned());
            }
            v
        }
        StashApply { index } => vec!["stash".into(), "apply".into(), format!("stash@{{{index}}}")],
        StashPop { index } => vec!["stash".into(), "pop".into(), format!("stash@{{{index}}}")],
        StashDrop { index } => vec!["stash".into(), "drop".into(), format!("stash@{{{index}}}")],
        StashBranch { index, name } => vec![
            "stash".into(),
            "branch".into(),
            name.clone(),
            format!("stash@{{{index}}}"),
        ],
        StashApplyFile { .. } => unreachable!("handled by stash::apply_file in run_action"),
        OpContinue | OpAbort | OpSkip => {
            let op = current_op(repo, c)?
                .ok_or("Nothing to continue: no merge, rebase or cherry-pick in progress")?;
            let flag = match a {
                OpContinue => "--continue",
                OpAbort => "--abort",
                _ if op == RepoOp::Merge => {
                    return Err("A merge can't be skipped; continue or abort it".into());
                }
                _ => "--skip",
            };
            s(&[op_verb(op), flag])
        }
    })
}

/// Worktrees kept in the repository's `.worktrees/` must not show as its changes, so the folder
/// ignores itself.
fn hide_worktrees_folder(worktree: &Path) -> Result<(), String> {
    let Some(folder) = worktree.parent().filter(|p| p.ends_with(".worktrees")) else {
        return Ok(());
    };
    let ignore = folder.join(".gitignore");
    if ignore.exists() {
        return Ok(());
    }
    std::fs::write(ignore, "*\n").map_err(|e| e.to_string())
}

/// Runs `a`. `askpass` (from `ensure_askpass`) lets git and ssh ask for credentials.
pub fn run_action(
    repo: &Path,
    a: &Action,
    askpass: Option<&Path>,
    c: &ConsoleLog,
) -> Result<(), String> {
    if let Action::StashApplyFile {
        hash,
        path,
        untracked,
    } = a
    {
        let status = if *untracked {
            crate::git::show::FileStatus::Untracked
        } else {
            crate::git::show::FileStatus::Modified
        };
        let f = crate::git::show::FileChange {
            path: path.clone(),
            old_path: None,
            status,
        };
        return Ok(crate::git::stash::apply_file(repo, hash, &f, c)?);
    }
    let args = action_args(repo, a, c)?;
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let ask = askpass.map(|p| p.to_string_lossy().into_owned());
    let mut env: Vec<(&str, &str)> = vec![("GIT_EDITOR", "true")];
    env.extend(askpass_env(ask.as_deref()));
    run_git_env(repo, &args, &env, c)?;
    if let Action::WorktreeAdd { path, .. } = a {
        hide_worktrees_folder(&repo.join(path))?;
    }
    Ok(())
}

/// The environment that routes git and ssh credential prompts to the askpass helper.
fn askpass_env(askpass: Option<&str>) -> Vec<(&str, &str)> {
    askpass.map_or_else(Vec::new, |p| {
        vec![
            ("GIT_ASKPASS", p),
            ("SSH_ASKPASS", p),
            ("SSH_ASKPASS_REQUIRE", "force"),
            ("DISPLAY", ":0"),
        ]
    })
}

/// Turns `dir` into a repository; the files already in it are left alone.
pub fn init(dir: &Path, c: &ConsoleLog) -> Result<(), String> {
    run_git(dir, &["init"], c)?;
    Ok(())
}

/// Clones `url` into a folder of `parent` named after the repository, and returns that folder.
pub fn clone(
    url: &str,
    parent: &Path,
    askpass: Option<&Path>,
    c: &ConsoleLog,
) -> Result<PathBuf, String> {
    let name = url
        .trim_end_matches('/')
        .trim_end_matches(".git")
        .trim_end_matches('/')
        .rsplit(['/', ':'])
        .next()
        .filter(|n| !matches!(*n, "" | "." | ".."))
        .ok_or_else(|| format!("Not a repository URL: {url}"))?;
    let ask = askpass.map(|p| p.to_string_lossy().into_owned());
    // `--` keeps a URL that starts with a dash from being read as an option.
    run_git_env(
        parent,
        &["clone", "--", url, name],
        &askpass_env(ask.as_deref()),
        c,
    )?;
    Ok(parent.join(name))
}

const ASKPASS: &str = r#"#!/bin/sh
# Generated by Cacti: shows git/ssh credential prompts as a native dialog.
exec /usr/bin/osascript \
  -e 'on run argv' \
  -e 'set p to item 1 of argv' \
  -e 'if p contains "assword" or p contains "assphrase" or p contains "PIN" or p contains "oken" then' \
  -e 'return text returned of (display dialog p default answer "" with hidden answer with title "Cacti" with icon note)' \
  -e 'else' \
  -e 'return text returned of (display dialog p default answer "" with title "Cacti" with icon note)' \
  -e 'end if' \
  -e 'end run' -- "$1"
"#;

/// Writes the askpass helper into `dir` and returns its path.
pub fn ensure_askpass(dir: &Path) -> std::io::Result<PathBuf> {
    use std::os::unix::fs::PermissionsExt;
    std::fs::create_dir_all(dir)?;
    let p = dir.join("askpass.sh");
    std::fs::write(&p, ASKPASS)?;
    std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o755))?;
    Ok(p)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::test_support::{TempRepo, git_in};
    use std::os::unix::fs::PermissionsExt;

    fn run(repo: &TempRepo, a: &Action) -> Result<(), String> {
        run_action(repo.path(), a, None, &ConsoleLog::default())
    }

    #[test]
    fn maps_simple_actions_to_git_args() {
        let repo = TempRepo::new();
        let c = ConsoleLog::default();
        let args = |a: Action| action_args(repo.path(), &a, &c).unwrap();
        assert_eq!(
            args(Action::Checkout { name: "dev".into() }),
            ["switch", "dev"]
        );
        assert_eq!(
            args(Action::PullBranch {
                name: "dev".into(),
                upstream: "origin/dev".into()
            }),
            ["fetch", "origin", "dev:dev"]
        );
        assert_eq!(
            args(Action::CheckoutRemote {
                name: "origin/feat/x".into()
            }),
            ["switch", "--track", "origin/feat/x"]
        );
        assert_eq!(
            args(Action::CreateBranch {
                name: "n".into(),
                start: "abc".into(),
                checkout: true
            }),
            ["switch", "-c", "n", "abc"]
        );
        assert_eq!(
            args(Action::DeleteBranch {
                name: "n".into(),
                force: true
            }),
            ["branch", "-D", "n"]
        );
        assert_eq!(
            args(Action::DeleteRemoteBranch {
                name: "origin/feat/x".into()
            }),
            ["push", "origin", "--delete", "feat/x"]
        );
        assert_eq!(
            args(Action::Reset {
                hash: "abc".into(),
                mode: ResetMode::Hard
            }),
            ["reset", "--hard", "abc"]
        );
        assert_eq!(
            args(Action::StashPush {
                message: "wip".into(),
                include_untracked: true,
                paths: vec![]
            }),
            ["stash", "push", "-u", "-m", "wip"]
        );
        assert_eq!(
            args(Action::StashPush {
                message: String::new(),
                include_untracked: false,
                paths: vec!["a".into(), "b/c".into()]
            }),
            ["stash", "push", "--", "a", "b/c"]
        );
        assert_eq!(
            args(Action::StashPop { index: 2 }),
            ["stash", "pop", "stash@{2}"]
        );
    }

    #[test]
    fn push_sets_upstream_when_missing() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "one");
        let bare = tempfile::TempDir::new().unwrap();
        git_in(bare.path(), &["init", "-q", "--bare", "-b", "main"]);
        repo.git(&["remote", "add", "origin", bare.path().to_str().unwrap()]);
        let c = ConsoleLog::default();
        assert_eq!(
            action_args(repo.path(), &Action::Push { force: false }, &c).unwrap(),
            ["push", "-u", "origin", "HEAD"]
        );
        run(&repo, &Action::Push { force: false }).unwrap();
        assert_eq!(
            action_args(repo.path(), &Action::Push { force: true }, &c).unwrap(),
            ["push", "--force-with-lease"]
        );
        assert_eq!(
            git_in(bare.path(), &["rev-parse", "main"]),
            repo.git(&["rev-parse", "HEAD"])
        );
    }

    #[test]
    fn cherry_pick_conflict_then_abort() {
        let repo = TempRepo::new();
        repo.commit("f.txt", "base\n", "base");
        repo.git(&["switch", "-q", "-c", "other"]);
        let pick = repo.commit("f.txt", "other\n", "other change");
        repo.git(&["switch", "-q", "main"]);
        repo.commit("f.txt", "main\n", "main change");
        let c = ConsoleLog::default();
        assert!(run(&repo, &Action::CherryPick { hash: pick }).is_err());
        assert_eq!(
            current_op(repo.path(), &c).unwrap(),
            Some(RepoOp::CherryPick)
        );
        run(&repo, &Action::OpAbort).unwrap();
        assert_eq!(current_op(repo.path(), &c).unwrap(), None);
        assert_eq!(
            std::fs::read_to_string(repo.path().join("f.txt")).unwrap(),
            "main\n"
        );
    }

    #[test]
    fn rebase_conflict_resolve_and_continue() {
        let repo = TempRepo::new();
        repo.commit("f.txt", "base\n", "base");
        repo.git(&["switch", "-q", "-c", "feat"]);
        repo.commit("f.txt", "feat\n", "feat change");
        repo.git(&["switch", "-q", "main"]);
        repo.commit("f.txt", "main\n", "main change");
        repo.git(&["switch", "-q", "feat"]);
        assert!(
            run(
                &repo,
                &Action::Rebase {
                    onto: "main".into()
                }
            )
            .is_err()
        );
        let c = ConsoleLog::default();
        assert_eq!(current_op(repo.path(), &c).unwrap(), Some(RepoOp::Rebase));
        repo.write("f.txt", b"resolved\n");
        repo.git(&["add", "f.txt"]);
        run(&repo, &Action::OpContinue).unwrap();
        assert_eq!(current_op(repo.path(), &c).unwrap(), None);
        assert_eq!(
            repo.git(&["log", "--format=%s", "-2"]).trim(),
            "feat change\nmain change"
        );
    }

    #[test]
    fn merge_and_revert_without_editor() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "a\n", "base");
        repo.git(&["switch", "-q", "-c", "side"]);
        repo.commit("b.txt", "b\n", "side work");
        repo.git(&["switch", "-q", "main"]);
        repo.commit("c.txt", "c\n", "main work");
        run(
            &repo,
            &Action::Merge {
                name: "side".into(),
            },
        )
        .unwrap();
        assert_eq!(
            repo.git(&["rev-list", "--parents", "-1", "HEAD"])
                .split_whitespace()
                .count(),
            3
        );
        let h = repo.git(&["rev-parse", "HEAD~1"]).trim().to_string();
        run(&repo, &Action::Revert { hash: h }).unwrap();
        assert!(!repo.path().join("c.txt").exists());
    }

    #[test]
    fn worktree_add_and_remove() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "one");
        let wt = repo
            .path()
            .parent()
            .unwrap()
            .join(format!("cacti-wt-{}", std::process::id()));
        let p = wt.to_string_lossy().to_string();
        run(
            &repo,
            &Action::WorktreeAdd {
                path: p.clone(),
                branch: "wt".into(),
                new_branch: true,
            },
        )
        .unwrap();
        assert!(wt.join("a").exists());
        run(
            &repo,
            &Action::WorktreeRemove {
                path: p,
                force: false,
            },
        )
        .unwrap();
        assert!(!wt.exists());
    }

    #[test]
    fn worktree_inside_the_repo_is_not_a_change() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "one");
        let wt = repo.path().join(".worktrees/wt");
        run(
            &repo,
            &Action::WorktreeAdd {
                path: wt.to_string_lossy().to_string(),
                branch: "wt".into(),
                new_branch: true,
            },
        )
        .unwrap();
        assert!(wt.join("a").exists());
        assert_eq!(repo.git(&["status", "--porcelain"]), "");
    }

    #[test]
    fn undo_commit_keeps_changes_staged() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "one");
        repo.commit("a", "2", "two");
        run(&repo, &Action::UndoCommit).unwrap();
        assert_eq!(repo.git(&["log", "--format=%s"]).trim(), "one");
        assert_eq!(repo.git(&["diff", "--cached", "--name-only"]).trim(), "a");
    }

    #[test]
    fn askpass_script_is_executable() {
        let dir = tempfile::TempDir::new().unwrap();
        let p = ensure_askpass(dir.path()).unwrap();
        assert_eq!(
            std::fs::metadata(&p).unwrap().permissions().mode() & 0o111,
            0o111
        );
        assert!(std::fs::read_to_string(&p).unwrap().contains("osascript"));
    }

    #[test]
    fn init_and_clone_make_openable_repositories() {
        let source = TempRepo::new();
        source.commit("a", "1", "first");
        let parent = tempfile::TempDir::new().unwrap();
        let c = ConsoleLog::default();
        let url = format!("{}/", source.path().display());
        let cloned = clone(&url, parent.path(), None, &c).unwrap();
        assert_eq!(cloned.file_name(), source.path().file_name());
        assert!(cloned.join("a").is_file());
        assert!(clone("https://host/..", parent.path(), None, &c).is_err());

        let fresh = tempfile::TempDir::new().unwrap();
        init(fresh.path(), &c).unwrap();
        assert!(fresh.path().join(".git").is_dir());
    }
}
