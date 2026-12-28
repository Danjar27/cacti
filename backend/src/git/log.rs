use crate::git::{ConsoleLog, GitError, run_git};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::Path;
use ts_rs::TS;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub enum RefKind {
    Head,
    LocalBranch,
    RemoteBranch,
    Tag,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct RefLabel {
    pub name: String,
    pub kind: RefKind,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct Commit {
    pub hash: String,
    pub parents: Vec<String>,
    pub author_name: String,
    pub author_email: String,
    #[ts(type = "number")]
    pub timestamp: i64,
    pub refs: Vec<RefLabel>,
    pub subject: String,
    pub is_head: bool,
}

pub const LOG_FORMAT: &str = "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%D%x1f%s%x1e";

fn parse_ref(full: &str) -> Option<RefLabel> {
    if let Some(n) = full.strip_prefix("tag: refs/tags/") {
        return Some(RefLabel {
            name: n.into(),
            kind: RefKind::Tag,
        });
    }
    if let Some(n) = full.strip_prefix("refs/heads/") {
        return Some(RefLabel {
            name: n.into(),
            kind: RefKind::LocalBranch,
        });
    }
    if let Some(n) = full.strip_prefix("refs/remotes/") {
        if n.ends_with("/HEAD") {
            return None;
        }
        return Some(RefLabel {
            name: n.into(),
            kind: RefKind::RemoteBranch,
        });
    }
    None // refs/stash and other namespaces are not shown as labels
}

/// Parses `%D` from `--decorate=full`; returns (labels, `is_head`).
fn parse_decorations(d: &str) -> (Vec<RefLabel>, bool) {
    let mut refs = Vec::new();
    let mut is_head = false;
    for part in d.split(", ").filter(|p| !p.is_empty()) {
        if let Some(target) = part.strip_prefix("HEAD -> ") {
            is_head = true;
            refs.extend(parse_ref(target));
        } else if part == "HEAD" {
            is_head = true;
            refs.push(RefLabel {
                name: "HEAD".into(),
                kind: RefKind::Head,
            });
        } else {
            refs.extend(parse_ref(part));
        }
    }
    (refs, is_head)
}

pub fn parse_log(raw: &str) -> Vec<Commit> {
    raw.split('\x1e')
        .map(|r| r.trim_start_matches('\n'))
        .filter(|r| !r.is_empty())
        .filter_map(|r| {
            let f: Vec<&str> = r.splitn(7, '\x1f').collect();
            if f.len() < 7 {
                return None;
            }
            let (refs, is_head) = parse_decorations(f[5]);
            Some(Commit {
                hash: f[0].into(),
                parents: f[1].split_whitespace().map(String::from).collect(),
                author_name: f[2].into(),
                author_email: f[3].into(),
                timestamp: f[4].parse().unwrap_or(0),
                refs,
                subject: f[6].into(),
                is_head,
            })
        })
        .collect()
}

/// Arguments for every branch, remote, tag and HEAD. Not refs/stash: `--all` would show stash commits.
fn every_ref(repo: &Path, console: &ConsoleLog) -> Vec<&'static str> {
    let mut args = vec!["--branches", "--remotes", "--tags"];
    if run_git(repo, &["rev-parse", "-q", "--verify", "HEAD"], console).is_ok() {
        args.push("HEAD");
    }
    args
}

/// The name of everyone with a commit in the log, sorted. Raw names, as `load_log` reports them.
pub fn authors(repo: &Path, console: &ConsoleLog) -> Result<Vec<String>, GitError> {
    let mut args = vec!["log", "--format=%an"];
    args.extend(every_ref(repo, console));
    let out = run_git(repo, &args, console)?;
    let names: BTreeSet<&str> = out.stdout.lines().collect();
    Ok(names.into_iter().map(String::from).collect())
}

/// `branch`: only that branch's history; `None`: every branch, remote, tag and HEAD.
pub fn load_log(
    repo: &Path,
    branch: Option<&str>,
    skip: usize,
    limit: usize,
    console: &ConsoleLog,
) -> Result<Vec<Commit>, GitError> {
    let skip = format!("--skip={skip}");
    let max = format!("--max-count={limit}");
    let mut args = vec![
        "log",
        "--topo-order",
        "--decorate=full",
        LOG_FORMAT,
        &skip,
        &max,
    ];
    if let Some(b) = branch {
        // --end-of-options: a name like `--all` is a revision, never a flag.
        args.extend(["--end-of-options", b]);
    } else {
        args.extend(every_ref(repo, console));
    }
    match run_git(repo, &args, console) {
        Ok(out) => Ok(parse_log(&out.stdout)),
        Err(GitError::Failed { stderr, .. }) if stderr.contains("does not have any commits") => {
            Ok(vec![])
        }
        Err(e) => Err(e),
    }
}

/// Commits that touched `path` (a file or a folder), newest first.
// ponytail: no `--follow`, so history stops at a rename; it only works on one file.
pub fn path_log(
    repo: &Path,
    path: &str,
    limit: usize,
    console: &ConsoleLog,
) -> Result<Vec<Commit>, GitError> {
    let max = format!("--max-count={limit}");
    match run_git(
        repo,
        &["log", "--decorate=full", LOG_FORMAT, &max, "--", path],
        console,
    ) {
        Ok(out) => Ok(parse_log(&out.stdout)),
        Err(GitError::Failed { stderr, .. }) if stderr.contains("does not have any commits") => {
            Ok(vec![])
        }
        Err(e) => Err(e),
    }
}

/// Commits on any branch whose message contains `query`, newest first.
pub fn search_commits(
    repo: &Path,
    query: &str,
    console: &ConsoleLog,
) -> Result<Vec<Commit>, GitError> {
    match run_git(
        repo,
        &[
            "log",
            "--all",
            "--decorate=full",
            LOG_FORMAT,
            "--max-count=50",
            "-i",
            "-F",
            "--grep",
            query,
        ],
        console,
    ) {
        Ok(out) => Ok(parse_log(&out.stdout)),
        Err(GitError::Failed { stderr, .. }) if stderr.contains("does not have any commits") => {
            Ok(vec![])
        }
        Err(e) => Err(e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::test_support::TempRepo;

    fn rec(hash: &str, parents: &str, refs: &str, subject: &str) -> String {
        format!("{hash}\x1f{parents}\x1fAna\x1fana@x.io\x1f1700000000\x1f{refs}\x1f{subject}\x1e\n")
    }

    #[test]
    fn parses_refs_and_parents() {
        let raw = rec(
            "aaa",
            "bbb ccc",
            "HEAD -> refs/heads/main, refs/remotes/origin/main, refs/remotes/origin/HEAD, tag: refs/tags/v1",
            "Merge",
        ) + &rec("bbb", "", "", "Init");
        let commits = parse_log(&raw);
        assert_eq!(commits.len(), 2);
        let c = &commits[0];
        assert_eq!(c.parents, vec!["bbb", "ccc"]);
        assert!(c.is_head);
        assert_eq!(
            c.refs,
            vec![
                RefLabel {
                    name: "main".into(),
                    kind: RefKind::LocalBranch
                },
                RefLabel {
                    name: "origin/main".into(),
                    kind: RefKind::RemoteBranch
                },
                RefLabel {
                    name: "v1".into(),
                    kind: RefKind::Tag
                },
            ]
        );
        assert_eq!(c.timestamp, 1_700_000_000);
        assert!(commits[1].parents.is_empty());
        assert!(!commits[1].is_head);
    }

    #[test]
    fn authors_come_from_every_branch_once() {
        let repo = TempRepo::new();
        let c = ConsoleLog::default();
        assert!(authors(repo.path(), &c).unwrap().is_empty());
        repo.commit("f", "1", "one");
        repo.git(&["checkout", "-q", "-b", "side"]);
        repo.git(&["config", "user.name", "Zoe Side"]);
        repo.commit("f", "2", "two");
        repo.commit("f", "3", "three");
        repo.git(&["checkout", "-q", "-"]);
        let names = authors(repo.path(), &c).unwrap();
        assert_eq!(names.len(), 2);
        assert_eq!(names[1], "Zoe Side");
    }

    #[test]
    fn subject_with_tab_pipe_emoji_survives() {
        let commits = parse_log(&rec("aaa", "", "", "fix:\tpipe | 🌵"));
        assert_eq!(commits[0].subject, "fix:\tpipe | 🌵");
    }

    #[test]
    fn detached_head_label() {
        let commits = parse_log(&rec("aaa", "", "HEAD, refs/heads/x", "s"));
        assert!(commits[0].is_head);
        assert_eq!(
            commits[0].refs,
            vec![
                RefLabel {
                    name: "HEAD".into(),
                    kind: RefKind::Head
                },
                RefLabel {
                    name: "x".into(),
                    kind: RefKind::LocalBranch
                },
            ]
        );
    }

    #[test]
    fn load_log_pages() {
        let repo = TempRepo::new();
        for i in 0..5 {
            repo.commit("f.txt", &i.to_string(), &format!("c{i}"));
        }
        let console = ConsoleLog::default();
        let first = load_log(repo.path(), None, 0, 3, &console).unwrap();
        assert_eq!(
            first.iter().map(|c| c.subject.as_str()).collect::<Vec<_>>(),
            ["c4", "c3", "c2"]
        );
        let second = load_log(repo.path(), None, 3, 3, &console).unwrap();
        assert_eq!(second.len(), 2);
        assert_eq!(second[1].subject, "c0");
    }

    #[test]
    fn load_log_hides_stash_commits() {
        let repo = TempRepo::new();
        repo.commit("f.txt", "1", "real");
        repo.write("f.txt", b"2");
        repo.git(&["stash", "push", "-q", "-m", "wip"]);
        let log = load_log(repo.path(), None, 0, 100, &ConsoleLog::default()).unwrap();
        assert_eq!(
            log.iter().map(|c| c.subject.as_str()).collect::<Vec<_>>(),
            ["real"]
        );
    }

    #[test]
    fn load_log_includes_detached_head() {
        let repo = TempRepo::new();
        repo.commit("f.txt", "1", "one");
        repo.git(&["switch", "-q", "--detach"]);
        repo.commit("f.txt", "2", "detached work");
        let log = load_log(repo.path(), None, 0, 100, &ConsoleLog::default()).unwrap();
        assert_eq!(log[0].subject, "detached work");
    }

    #[test]
    fn load_log_empty_repo() {
        let repo = TempRepo::new();
        let console = ConsoleLog::default();
        assert!(
            load_log(repo.path(), None, 0, 100, &console)
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn load_log_can_isolate_one_branch() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "base");
        repo.git(&["checkout", "-q", "-b", "side"]);
        repo.commit("b", "1", "side work");
        repo.git(&["checkout", "-q", "main"]);
        repo.commit("a", "2", "main work");
        let c = ConsoleLog::default();
        let subjects = |b: Option<&str>| {
            load_log(repo.path(), b, 0, 50, &c)
                .unwrap()
                .into_iter()
                .map(|x| x.subject)
                .collect::<Vec<_>>()
        };
        assert_eq!(subjects(Some("main")), ["main work", "base"]);
        assert_eq!(subjects(Some("side")), ["side work", "base"]);
        assert_eq!(subjects(None).len(), 3);
        assert!(load_log(repo.path(), Some("--all"), 0, 50, &c).is_err());
    }

    #[test]
    fn path_log_lists_only_commits_touching_the_path() {
        let repo = TempRepo::new();
        repo.commit("a/x", "1", "first");
        repo.commit("b", "1", "other");
        repo.commit("a/x", "2", "second");
        let c = ConsoleLog::default();
        let subjects = |p: &str| -> Vec<String> {
            path_log(repo.path(), p, 10, &c)
                .unwrap()
                .into_iter()
                .map(|c| c.subject)
                .collect()
        };
        assert_eq!(subjects("a/x"), ["second", "first"]);
        assert_eq!(subjects("a"), ["second", "first"]);
        assert_eq!(subjects("b"), ["other"]);
    }

    #[test]
    fn finds_commits_by_message() {
        let repo = TempRepo::new();
        let c = ConsoleLog::default();
        assert!(search_commits(repo.path(), "fix", &c).unwrap().is_empty());
        repo.commit("a.txt", "1", "Add login");
        repo.commit("b.txt", "2", "Fix Login bug");
        let found = search_commits(repo.path(), "login", &c).unwrap();
        assert_eq!(found.len(), 2);
        assert_eq!(search_commits(repo.path(), "bug", &c).unwrap().len(), 1);
    }
}
