use crate::git::log::{Commit, LOG_FORMAT, parse_log};
use crate::git::show::{
    FileChange, FileDiff, FileStatus, make_diff, read_blob, status_from_letter,
};
use crate::git::{ConsoleLog, GitError, run_git, run_git_full};
use serde::Serialize;
use std::path::Path;
use ts_rs::TS;

#[derive(Debug, Clone, Default, Serialize, TS)]
#[ts(export, export_to = "../../src/bindings/")]
pub struct Status {
    pub staged: Vec<FileChange>,
    pub unstaged: Vec<FileChange>,
    pub untracked: Vec<FileChange>,
    pub conflicted: Vec<FileChange>,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../src/bindings/")]
pub struct Hunk {
    pub header: String,
    pub lines: Vec<String>,
}

fn change(letter: char, path: &str, old: Option<&str>) -> FileChange {
    FileChange {
        path: path.into(),
        old_path: old.map(String::from),
        status: status_from_letter(letter),
    }
}

/// Parses `git status --porcelain=v2 -z`.
pub fn parse_status_v2(raw: &str) -> Status {
    let mut s = Status::default();
    let mut toks = raw.split('\0').filter(|t| !t.is_empty());
    while let Some(t) = toks.next() {
        let kind = t.as_bytes()[0];
        match kind {
            b'1' | b'2' => {
                let n = if kind == b'1' { 9 } else { 10 };
                let f: Vec<&str> = t.splitn(n, ' ').collect();
                if f.len() < n {
                    continue;
                }
                let path = f[n - 1];
                let old = if kind == b'2' { toks.next() } else { None };
                let xy: Vec<char> = f[1].chars().collect();
                if xy[0] != '.' {
                    s.staged.push(change(xy[0], path, old));
                }
                if xy[1] != '.' {
                    s.unstaged.push(change(xy[1], path, None));
                }
            }
            b'u' => {
                if let Some(path) = t.splitn(11, ' ').nth(10) {
                    s.conflicted.push(FileChange {
                        path: path.into(),
                        old_path: None,
                        status: FileStatus::Conflicted,
                    });
                }
            }
            b'?' => s.untracked.push(FileChange {
                path: t[2..].into(),
                old_path: None,
                status: FileStatus::Untracked,
            }),
            _ => {}
        }
    }
    s
}

pub fn status(repo: &Path, c: &ConsoleLog) -> Result<Status, GitError> {
    let out = run_git(
        repo,
        &["status", "--porcelain=v2", "-z", "--untracked-files=all"],
        c,
    )?;
    Ok(parse_status_v2(&out.stdout))
}

fn with_paths<'a>(base: &[&'a str], paths: &'a [String]) -> Vec<&'a str> {
    let mut a = base.to_vec();
    a.push("--");
    a.extend(paths.iter().map(String::as_str));
    a
}

pub fn stage(repo: &Path, paths: &[String], c: &ConsoleLog) -> Result<(), GitError> {
    run_git(repo, &with_paths(&["add", "-A"], paths), c).map(|_| ())
}

fn has_head(repo: &Path, c: &ConsoleLog) -> bool {
    run_git(repo, &["rev-parse", "-q", "--verify", "HEAD"], c).is_ok()
}

pub fn unstage(repo: &Path, paths: &[String], c: &ConsoleLog) -> Result<(), GitError> {
    if has_head(repo, c) {
        run_git(repo, &with_paths(&["restore", "--staged"], paths), c).map(|_| ())
    } else {
        run_git(repo, &with_paths(&["rm", "--cached", "-q", "-r"], paths), c).map(|_| ())
    }
}

/// Rolls files back to HEAD: tracked files are restored, staged new files and untracked files removed.
pub fn discard(repo: &Path, files: &[FileChange], c: &ConsoleLog) -> Result<(), GitError> {
    let (mut restore, mut remove, mut clean) = (Vec::new(), Vec::new(), Vec::new());
    let mut seen = std::collections::HashSet::new();
    let added: std::collections::HashSet<&str> = files
        .iter()
        .filter(|f| f.status == FileStatus::Added)
        .map(|f| f.path.as_str())
        .collect();
    for f in files {
        if !seen.insert(f.path.clone()) {
            continue;
        }
        match f.status {
            FileStatus::Untracked => clean.push(f.path.clone()),
            _ if added.contains(f.path.as_str()) => remove.push(f.path.clone()),
            FileStatus::Renamed | FileStatus::Copied => {
                remove.push(f.path.clone());
                if f.status == FileStatus::Renamed {
                    restore.extend(f.old_path.clone());
                }
            }
            _ => restore.push(f.path.clone()),
        }
    }
    if !remove.is_empty() {
        run_git(repo, &with_paths(&["rm", "-f", "-q", "-r"], &remove), c)?;
    }
    if !restore.is_empty() {
        run_git(
            repo,
            &with_paths(
                &["restore", "--source=HEAD", "--staged", "--worktree"],
                &restore,
            ),
            c,
        )?;
    }
    if !clean.is_empty() {
        run_git(repo, &with_paths(&["clean", "-f", "-q"], &clean), c)?;
    }
    Ok(())
}

pub fn commit(repo: &Path, message: &str, amend: bool, c: &ConsoleLog) -> Result<(), String> {
    if message.trim().is_empty() {
        return Err("Commit message is empty".into());
    }
    let mut args = vec!["commit", "-q", "-F", "-"];
    if amend {
        args.push("--amend");
    }
    run_git_full(repo, &args, &[], Some(message.as_bytes()), c)?;
    Ok(())
}

/// Changes only the last commit's message; staged changes stay staged.
pub fn reword_head(repo: &Path, message: &str, c: &ConsoleLog) -> Result<(), String> {
    if message.trim().is_empty() {
        return Err("Commit message is empty".into());
    }
    run_git_full(
        repo,
        &["commit", "-q", "--amend", "--only", "-F", "-"],
        &[],
        Some(message.as_bytes()),
        c,
    )?;
    Ok(())
}

/// Diff of a working change: staged = HEAD vs index, unstaged = index vs working tree.
pub fn working_file_diff(
    repo: &Path,
    path: &str,
    old_path: Option<&str>,
    staged: bool,
    c: &ConsoleLog,
) -> Result<FileDiff, GitError> {
    let (old, new) = if staged {
        (
            read_blob(repo, &format!("HEAD:{}", old_path.unwrap_or(path)), c)?,
            read_blob(repo, &format!(":{path}"), c)?,
        )
    } else {
        let disk = std::fs::read(repo.join(path))
            .map_or_default(|b| String::from_utf8_lossy(&b).into_owned());
        (read_blob(repo, &format!(":{path}"), c)?, disk)
    };
    Ok(make_diff(path, old, new))
}

fn raw_diff(repo: &Path, path: &str, staged: bool, c: &ConsoleLog) -> Result<String, GitError> {
    // Fixed a/ b/ prefixes so `git apply` accepts the patch whatever the user's diff config.
    let mut args = vec![
        "diff",
        "--no-color",
        "--no-ext-diff",
        "-U3",
        "--src-prefix=a/",
        "--dst-prefix=b/",
    ];
    if staged {
        args.push("--cached");
    }
    args.extend(["--", path]);
    Ok(run_git(repo, &args, c)?.stdout)
}

/// Splits a unified diff into (file header, hunks).
fn split_hunks(diff: &str) -> (String, Vec<Hunk>) {
    let mut header = String::new();
    let mut hunks: Vec<Hunk> = Vec::new();
    // Split on \n only: CRLF files keep their \r so the rebuilt patch still applies.
    for line in diff
        .strip_suffix('\n')
        .unwrap_or(diff)
        .split('\n')
        .filter(|_| !diff.is_empty())
    {
        if line.starts_with("@@") {
            hunks.push(Hunk {
                header: line.into(),
                lines: Vec::new(),
            });
        } else if let Some(h) = hunks.last_mut() {
            h.lines.push(line.into());
        } else {
            header.push_str(line);
            header.push('\n');
        }
    }
    (header, hunks)
}

pub fn working_hunks(
    repo: &Path,
    path: &str,
    staged: bool,
    c: &ConsoleLog,
) -> Result<Vec<Hunk>, GitError> {
    Ok(split_hunks(&raw_diff(repo, path, staged, c)?).1)
}

/// Stages hunk `index` of the unstaged diff, or unstages it from the staged diff when `staged`.
pub fn stage_hunk(
    repo: &Path,
    path: &str,
    index: usize,
    staged: bool,
    c: &ConsoleLog,
) -> Result<(), String> {
    let (header, hunks) = split_hunks(&raw_diff(repo, path, staged, c)?);
    let h = hunks
        .get(index)
        .ok_or("That change is no longer there; refresh and try again")?;
    let mut patch = header;
    patch.push_str(&h.header);
    patch.push('\n');
    for l in &h.lines {
        patch.push_str(l);
        patch.push('\n');
    }
    let mut args = vec!["apply", "--cached", "-"];
    if staged {
        args.insert(2, "-R");
    }
    run_git_full(repo, &args, &[], Some(patch.as_bytes()), c)?;
    Ok(())
}

/// Commits on HEAD not yet pushed: vs upstream if set, else commits on no remote.
pub fn unpushed(repo: &Path, c: &ConsoleLog) -> Result<Vec<Commit>, GitError> {
    if !has_head(repo, c) {
        return Ok(vec![]);
    }
    let has_upstream = run_git(repo, &["rev-parse", "-q", "--verify", "@{u}"], c).is_ok();
    let args: Vec<&str> = if has_upstream {
        vec!["log", "--decorate=full", LOG_FORMAT, "@{u}..HEAD"]
    } else {
        vec![
            "log",
            "--decorate=full",
            LOG_FORMAT,
            "--max-count=50",
            "HEAD",
            "--not",
            "--remotes",
        ]
    };
    Ok(parse_log(&run_git(repo, &args, c)?.stdout))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::show::FileStatus;
    use crate::git::test_support::TempRepo;

    fn paths(v: &[FileChange]) -> Vec<&str> {
        v.iter().map(|f| f.path.as_str()).collect()
    }

    #[test]
    fn parses_v2_records() {
        let raw = "1 M. N... 100644 100644 100644 aaa bbb staged file.txt\0\
                   1 .M N... 100644 100644 100644 aaa bbb work.txt\0\
                   1 MM N... 100644 100644 100644 aaa bbb both.txt\0\
                   2 R. N... 100644 100644 100644 aaa bbb R100 new name.txt\0old name.txt\0\
                   u UU N... 100644 100644 100644 100644 a b c conflict.txt\0\
                   ? untracked dir/x.txt\0";
        let s = parse_status_v2(raw);
        assert_eq!(
            paths(&s.staged),
            ["staged file.txt", "both.txt", "new name.txt"]
        );
        assert_eq!(s.staged[2].status, FileStatus::Renamed);
        assert_eq!(s.staged[2].old_path.as_deref(), Some("old name.txt"));
        assert_eq!(paths(&s.unstaged), ["work.txt", "both.txt"]);
        assert_eq!(paths(&s.conflicted), ["conflict.txt"]);
        assert_eq!(paths(&s.untracked), ["untracked dir/x.txt"]);
        assert_eq!(s.untracked[0].status, FileStatus::Untracked);
    }

    #[test]
    fn stage_unstage_commit_roundtrip() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1\n", "first");
        repo.write("a.txt", b"2\n");
        repo.write("new.txt", b"n\n");
        let c = ConsoleLog::default();
        let s = status(repo.path(), &c).unwrap();
        assert_eq!(paths(&s.unstaged), ["a.txt"]);
        assert_eq!(paths(&s.untracked), ["new.txt"]);

        stage(repo.path(), &["a.txt".into(), "new.txt".into()], &c).unwrap();
        let s = status(repo.path(), &c).unwrap();
        assert_eq!(paths(&s.staged), ["a.txt", "new.txt"]);
        assert!(s.unstaged.is_empty() && s.untracked.is_empty());

        unstage(repo.path(), &["new.txt".into()], &c).unwrap();
        let s = status(repo.path(), &c).unwrap();
        assert_eq!(paths(&s.staged), ["a.txt"]);
        assert_eq!(paths(&s.untracked), ["new.txt"]);

        commit(repo.path(), "second\n\nbody", false, &c).unwrap();
        assert_eq!(
            repo.git(&["log", "-1", "--format=%B"]).trim(),
            "second\n\nbody"
        );
        assert_eq!(
            paths(&status(repo.path(), &c).unwrap().untracked),
            ["new.txt"]
        );
    }

    #[test]
    fn empty_message_rejected_and_amend_works() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1", "first");
        let c = ConsoleLog::default();
        assert_eq!(
            commit(repo.path(), "  \n", false, &c).unwrap_err(),
            "Commit message is empty"
        );
        repo.write("a.txt", b"2");
        stage(repo.path(), &["a.txt".into()], &c).unwrap();
        commit(repo.path(), "first (amended)", true, &c).unwrap();
        assert_eq!(repo.git(&["rev-list", "--count", "HEAD"]).trim(), "1");
        assert_eq!(
            repo.git(&["log", "-1", "--format=%s"]).trim(),
            "first (amended)"
        );
    }

    #[test]
    fn reword_head_leaves_staged_changes_alone() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1", "typo mesage");
        repo.write("a.txt", b"2");
        let c = ConsoleLog::default();
        stage(repo.path(), &["a.txt".into()], &c).unwrap();
        reword_head(repo.path(), "fixed message", &c).unwrap();
        assert_eq!(
            repo.git(&["log", "-1", "--format=%s"]).trim(),
            "fixed message"
        );
        assert_eq!(paths(&status(repo.path(), &c).unwrap().staged), ["a.txt"]);
    }

    #[test]
    fn unstage_in_empty_repo() {
        let repo = TempRepo::new();
        repo.write("a.txt", b"1");
        let c = ConsoleLog::default();
        stage(repo.path(), &["a.txt".into()], &c).unwrap();
        unstage(repo.path(), &["a.txt".into()], &c).unwrap();
        assert_eq!(
            paths(&status(repo.path(), &c).unwrap().untracked),
            ["a.txt"]
        );
    }

    #[test]
    fn discard_tracked_added_and_untracked() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1\n", "first");
        repo.write("a.txt", b"changed\n");
        repo.write("added.txt", b"x");
        repo.write("junk.txt", b"y");
        let c = ConsoleLog::default();
        stage(repo.path(), &["added.txt".into()], &c).unwrap();
        let s = status(repo.path(), &c).unwrap();
        let all: Vec<FileChange> = s
            .staged
            .iter()
            .chain(&s.unstaged)
            .chain(&s.untracked)
            .cloned()
            .collect();
        discard(repo.path(), &all, &c).unwrap();
        let s = status(repo.path(), &c).unwrap();
        assert!(
            s.staged.is_empty() && s.unstaged.is_empty() && s.untracked.is_empty(),
            "{s:?}"
        );
        assert_eq!(
            std::fs::read_to_string(repo.path().join("a.txt")).unwrap(),
            "1\n"
        );
        assert!(!repo.path().join("added.txt").exists());
    }

    #[test]
    fn discard_treats_names_literally_not_as_globs() {
        let repo = TempRepo::new();
        repo.commit("keep.txt", "k", "first");
        repo.write("app/[id].tsx", b"x");
        repo.write("app/i.tsx", b"mine");
        repo.write("app/d.tsx", b"mine too");
        let c = ConsoleLog::default();
        let target = FileChange {
            path: "app/[id].tsx".into(),
            old_path: None,
            status: FileStatus::Untracked,
        };
        discard(repo.path(), &[target], &c).unwrap();
        assert!(!repo.path().join("app/[id].tsx").exists());
        assert!(
            repo.path().join("app/i.tsx").exists(),
            "glob matched an unselected file"
        );
        assert!(repo.path().join("app/d.tsx").exists());
        stage(repo.path(), &["app/[id].tsx".into()], &c).ok();
        assert!(
            status(repo.path(), &c).unwrap().staged.is_empty(),
            "glob staged unselected files"
        );
    }

    #[test]
    fn crlf_hunks_stage() {
        let repo = TempRepo::new();
        repo.git(&["config", "core.autocrlf", "false"]);
        let base: String = (1..=30).map(|i| format!("line {i}\r\n")).collect();
        repo.commit("w.txt", &base, "first");
        repo.write(
            "w.txt",
            base.replace("line 2\r\n", "two\r\n")
                .replace("line 28\r\n", "28!\r\n")
                .as_bytes(),
        );
        let c = ConsoleLog::default();
        stage_hunk(repo.path(), "w.txt", 0, false, &c).unwrap();
        assert_eq!(
            working_hunks(repo.path(), "w.txt", true, &c).unwrap().len(),
            1
        );
    }

    #[test]
    fn hunks_stage_with_noprefix_config() {
        let repo = TempRepo::new();
        repo.git(&["config", "diff.noprefix", "true"]);
        let base: String = (1..=30).map(|i| format!("line {i}\n")).collect();
        repo.commit("f.txt", &base, "first");
        repo.write("f.txt", base.replace("line 2\n", "two\n").as_bytes());
        let c = ConsoleLog::default();
        stage_hunk(repo.path(), "f.txt", 0, false, &c).unwrap();
        assert_eq!(
            working_hunks(repo.path(), "f.txt", true, &c).unwrap().len(),
            1
        );
    }

    #[test]
    fn hunks_stage_individually() {
        let repo = TempRepo::new();
        let base: String = (1..=30).map(|i| format!("line {i}\n")).collect();
        repo.commit("f.txt", &base, "first");
        let changed = base
            .replace("line 2\n", "line two\n")
            .replace("line 28\n", "line twenty-eight\n");
        repo.write("f.txt", changed.as_bytes());
        let c = ConsoleLog::default();
        let hunks = working_hunks(repo.path(), "f.txt", false, &c).unwrap();
        assert_eq!(hunks.len(), 2);
        assert!(hunks[0].lines.iter().any(|l| l == "+line two"));
        stage_hunk(repo.path(), "f.txt", 1, false, &c).unwrap();
        let staged = working_hunks(repo.path(), "f.txt", true, &c).unwrap();
        assert_eq!(staged.len(), 1);
        assert!(staged[0].lines.iter().any(|l| l == "+line twenty-eight"));
        assert_eq!(
            working_hunks(repo.path(), "f.txt", false, &c)
                .unwrap()
                .len(),
            1
        );
        stage_hunk(repo.path(), "f.txt", 0, true, &c).unwrap(); // unstage it again
        assert!(
            working_hunks(repo.path(), "f.txt", true, &c)
                .unwrap()
                .is_empty()
        );
        assert_eq!(
            working_hunks(repo.path(), "f.txt", false, &c)
                .unwrap()
                .len(),
            2
        );
    }

    #[test]
    fn working_file_diff_sides() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "head\n", "first");
        repo.write("a.txt", b"index\n");
        let c = ConsoleLog::default();
        stage(repo.path(), &["a.txt".into()], &c).unwrap();
        repo.write("a.txt", b"work\n");
        repo.write("u.txt", b"untracked\n");
        let st = working_file_diff(repo.path(), "a.txt", None, true, &c).unwrap();
        assert_eq!(
            (st.old_text.as_str(), st.new_text.as_str()),
            ("head\n", "index\n")
        );
        let un = working_file_diff(repo.path(), "a.txt", None, false, &c).unwrap();
        assert_eq!(
            (un.old_text.as_str(), un.new_text.as_str()),
            ("index\n", "work\n")
        );
        let ut = working_file_diff(repo.path(), "u.txt", None, false, &c).unwrap();
        assert_eq!(
            (ut.old_text.as_str(), ut.new_text.as_str()),
            ("", "untracked\n")
        );
    }

    #[test]
    fn unpushed_without_and_with_upstream() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "one");
        repo.commit("a", "2", "two");
        let c = ConsoleLog::default();
        assert_eq!(unpushed(repo.path(), &c).unwrap().len(), 2);
        let bare = tempfile::TempDir::new().unwrap();
        crate::git::test_support::git_in(bare.path(), &["init", "-q", "--bare", "-b", "main"]);
        repo.git(&["remote", "add", "origin", bare.path().to_str().unwrap()]);
        repo.git(&["push", "-q", "-u", "origin", "main"]);
        repo.commit("a", "3", "three");
        let u = unpushed(repo.path(), &c).unwrap();
        assert_eq!(u.len(), 1);
        assert_eq!(u[0].subject, "three");
    }

    #[test]
    fn unpushed_lists_head_first_even_with_skewed_dates() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "one");
        repo.git(&["checkout", "-q", "-b", "side"]);
        repo.write("b", b"x");
        repo.git(&["add", "b"]);
        let st = std::process::Command::new("git")
            .current_dir(repo.path())
            .env("GIT_COMMITTER_DATE", "2099-01-01T00:00:00")
            .args(["commit", "-q", "-m", "future"])
            .status()
            .unwrap();
        assert!(st.success());
        repo.git(&["checkout", "-q", "main"]);
        repo.git(&["merge", "-q", "--no-ff", "-m", "merge side", "side"]);
        let u = unpushed(repo.path(), &ConsoleLog::default()).unwrap();
        assert!(u[0].is_head, "first unpushed was {:?}", u[0].subject);
    }
}
