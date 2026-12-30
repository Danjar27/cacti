use crate::git::log::RefKind;
use crate::git::{ConsoleLog, GitError, run_git};
use serde::Serialize;
use std::path::Path;
use ts_rs::TS;

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct Branch {
    pub name: String,
    pub kind: RefKind,
    pub target: String,
    pub upstream: Option<String>,
    pub ahead: u32,
    pub behind: u32,
    pub upstream_gone: bool,
    pub is_current: bool,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct Worktree {
    pub path: String,
    pub branch: Option<String>,
    pub head: String,
    pub is_main: bool,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct HeadInfo {
    pub branch: Option<String>,
    pub short_hash: Option<String>,
}

/// A linked worktree's place: its main project, and the branch it has checked out.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct WorktreeOf {
    pub main: String,
    pub branch: Option<String>,
}

/// Read from the files, so it works for a project no tab has opened. `None` unless `path` is a
/// linked worktree of a repository that has a main folder.
pub fn worktree_of(path: &Path) -> Option<WorktreeOf> {
    let link = std::fs::read_to_string(path.join(".git")).ok()?;
    let git_dir = path.join(link.trim().strip_prefix("gitdir: ")?);
    let git_dir = git_dir.canonicalize().ok()?;
    let worktrees = git_dir.parent().filter(|p| p.ends_with("worktrees"))?;
    let dot_git = worktrees.parent().filter(|p| p.ends_with(".git"))?;
    let head = std::fs::read_to_string(git_dir.join("HEAD")).ok()?;
    Some(WorktreeOf {
        main: dot_git.parent()?.to_string_lossy().into_owned(),
        branch: head
            .trim()
            .strip_prefix("ref: refs/heads/")
            .map(String::from),
    })
}

fn parse_track(t: &str) -> (u32, u32, bool) {
    if t == "gone" {
        return (0, 0, true);
    }
    let (mut a, mut b) = (0, 0);
    for part in t.split(", ") {
        if let Some(n) = part.strip_prefix("ahead ") {
            a = n.parse().unwrap_or(0);
        } else if let Some(n) = part.strip_prefix("behind ") {
            b = n.parse().unwrap_or(0);
        }
    }
    (a, b, false)
}

pub fn list_refs(repo: &Path, console: &ConsoleLog) -> Result<Vec<Branch>, GitError> {
    let out = run_git(
        repo,
        &[
            "for-each-ref",
            "--format=%(refname)%1f%(objectname)%1f%(upstream:short)%1f%(upstream:track,nobracket)%1f%(HEAD)%1f%(*objectname)",
            "refs/heads",
            "refs/remotes",
            "refs/tags",
        ],
        console,
    )?;
    Ok(out
        .stdout
        .lines()
        .filter_map(|line| {
            let f: Vec<&str> = line.split('\x1f').collect();
            if f.len() < 6 {
                return None;
            }
            let (name, kind) = if let Some(n) = f[0].strip_prefix("refs/heads/") {
                (n, RefKind::LocalBranch)
            } else if let Some(n) = f[0].strip_prefix("refs/remotes/") {
                if n.ends_with("/HEAD") || !n.contains('/') {
                    return None;
                }
                (n, RefKind::RemoteBranch)
            } else {
                let n = f[0].strip_prefix("refs/tags/")?;
                (n, RefKind::Tag)
            };
            let (ahead, behind, gone) = parse_track(f[3]);
            // annotated tags point at a tag object; %(*objectname) is the commit
            let target = if f[5].is_empty() { f[1] } else { f[5] };
            Some(Branch {
                name: name.into(),
                kind,
                target: target.into(),
                upstream: (!f[2].is_empty()).then(|| f[2].to_string()),
                ahead,
                behind,
                upstream_gone: gone,
                is_current: f[4] == "*",
            })
        })
        .collect())
}

pub fn list_worktrees(repo: &Path, console: &ConsoleLog) -> Result<Vec<Worktree>, GitError> {
    let out = run_git(repo, &["worktree", "list", "--porcelain"], console)?;
    Ok(out
        .stdout
        .split("\n\n")
        .filter(|r| !r.trim().is_empty())
        .enumerate()
        .map(|(i, rec)| {
            let mut w = Worktree {
                path: String::new(),
                branch: None,
                head: String::new(),
                is_main: i == 0,
            };
            for l in rec.lines() {
                if let Some(p) = l.strip_prefix("worktree ") {
                    w.path = p.into();
                } else if let Some(h) = l.strip_prefix("HEAD ") {
                    w.head = h.into();
                } else if let Some(b) = l.strip_prefix("branch ") {
                    w.branch = Some(b.trim_start_matches("refs/heads/").into());
                }
            }
            w
        })
        .collect())
}

pub fn head_info(repo: &Path, console: &ConsoleLog) -> Result<HeadInfo, GitError> {
    let branch = run_git(repo, &["symbolic-ref", "-q", "--short", "HEAD"], console)
        .ok()
        .map(|o| o.stdout.trim().to_string());
    let short_hash = match run_git(
        repo,
        &["rev-parse", "--short", "-q", "--verify", "HEAD"],
        console,
    ) {
        Ok(o) => Some(o.stdout.trim().to_string()),
        Err(GitError::Failed { .. }) => None,
        Err(e) => return Err(e),
    };
    Ok(HeadInfo { branch, short_hash })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::test_support::{TempRepo, git_in};

    fn with_origin() -> (TempRepo, tempfile::TempDir) {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1", "first");
        let bare = tempfile::TempDir::new().unwrap();
        git_in(bare.path(), &["init", "-q", "--bare", "-b", "main"]);
        repo.git(&["remote", "add", "origin", bare.path().to_str().unwrap()]);
        repo.git(&["push", "-q", "-u", "origin", "main"]);
        repo.git(&["remote", "set-head", "origin", "main"]);
        (repo, bare)
    }

    #[test]
    fn lists_local_remote_tags() {
        let (repo, _bare) = with_origin();
        repo.git(&["branch", "feat/x"]);
        repo.git(&["tag", "v1"]);
        let refs = list_refs(repo.path(), &ConsoleLog::default()).unwrap();
        let find = |n: &str| {
            refs.iter()
                .find(|b| b.name == n)
                .unwrap_or_else(|| panic!("{n} missing: {refs:?}"))
        };
        assert!(find("main").is_current);
        assert_eq!(find("main").kind, RefKind::LocalBranch);
        assert_eq!(find("feat/x").kind, RefKind::LocalBranch);
        assert!(!find("feat/x").is_current);
        assert_eq!(find("origin/main").kind, RefKind::RemoteBranch);
        assert_eq!(find("v1").kind, RefKind::Tag);
        assert!(
            refs.iter()
                .all(|b| b.name != "origin/HEAD" && b.name != "origin")
        );
    }

    #[test]
    fn ahead_behind() {
        let (repo, _bare) = with_origin();
        repo.commit("a.txt", "2", "second");
        let refs = list_refs(repo.path(), &ConsoleLog::default()).unwrap();
        let main = refs.iter().find(|b| b.name == "main").unwrap();
        assert_eq!(main.upstream.as_deref(), Some("origin/main"));
        assert_eq!((main.ahead, main.behind), (1, 0));
    }

    #[test]
    fn worktrees() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1", "first");
        let wt = repo
            .path()
            .parent()
            .unwrap()
            .join(format!("wt-{}", std::process::id()));
        repo.git(&[
            "worktree",
            "add",
            "-q",
            wt.to_str().unwrap(),
            "-b",
            "wt-branch",
        ]);
        let list = list_worktrees(repo.path(), &ConsoleLog::default()).unwrap();
        let link = worktree_of(&wt).unwrap();
        assert_eq!(link.branch.as_deref(), Some("wt-branch"));
        assert_eq!(Path::new(&link.main), repo.path().canonicalize().unwrap());
        assert_eq!(worktree_of(repo.path()), None);
        std::fs::remove_dir_all(&wt).ok();
        assert_eq!(list.len(), 2);
        assert!(list[0].is_main);
        assert_eq!(list[0].branch.as_deref(), Some("main"));
        assert_eq!(list[1].branch.as_deref(), Some("wt-branch"));
        assert!(!list[1].is_main);
    }

    #[test]
    fn detached_head_info() {
        let repo = TempRepo::new();
        let h = repo.commit("a.txt", "1", "first");
        repo.commit("a.txt", "2", "second");
        let c = ConsoleLog::default();
        assert_eq!(
            head_info(repo.path(), &c).unwrap().branch.as_deref(),
            Some("main")
        );
        repo.git(&["checkout", "-q", &h]);
        let info = head_info(repo.path(), &c).unwrap();
        assert_eq!(info.branch, None);
        assert!(info.short_hash.unwrap().len() >= 7);
    }

    #[test]
    fn empty_repo_head_info() {
        let repo = TempRepo::new();
        let info = head_info(repo.path(), &ConsoleLog::default()).unwrap();
        assert_eq!(info.branch.as_deref(), Some("main"));
        assert_eq!(info.short_hash, None);
    }
}
