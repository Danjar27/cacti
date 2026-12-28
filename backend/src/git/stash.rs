use crate::git::show::{
    FileChange, FileDiff, FileStatus, make_diff, parse_name_status_z, read_blob,
};
use crate::git::{ConsoleLog, GitError, run_git, run_git_full};
use serde::Serialize;
use std::path::Path;
use ts_rs::TS;

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct Stash {
    pub index: u32,
    pub hash: String,
    pub message: String,
    pub branch: String,
    #[ts(type = "number")]
    pub timestamp: i64,
}

pub fn list_stashes(repo: &Path, c: &ConsoleLog) -> Result<Vec<Stash>, GitError> {
    let out = run_git(
        repo,
        &["stash", "list", "--format=%gd%x1f%H%x1f%gs%x1f%ct"],
        c,
    )?;
    Ok(out
        .stdout
        .lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.split('\x1f').collect();
            if f.len() < 4 {
                return None;
            }
            let index = f[0]
                .trim_start_matches("stash@{")
                .trim_end_matches('}')
                .parse()
                .ok()?;
            let (prefix, message) = f[2].split_once(": ").unwrap_or(("", f[2]));
            Some(Stash {
                index,
                hash: f[1].into(),
                message: message.into(),
                branch: prefix.rsplit(' ').next().unwrap_or("").into(),
                timestamp: f[3].parse().unwrap_or(0),
            })
        })
        .collect())
}

/// Tracked changes in the stash, plus untracked files it saved (status `Untracked`).
pub fn stash_files(repo: &Path, hash: &str, c: &ConsoleLog) -> Result<Vec<FileChange>, GitError> {
    let base = format!("{hash}^1");
    let tracked = run_git(
        repo,
        &[
            "diff-tree",
            "-r",
            "-z",
            "-M",
            "--name-status",
            "--no-commit-id",
            &base,
            hash,
        ],
        c,
    )?;
    let mut files = parse_name_status_z(&tracked.stdout);
    let u = format!("{hash}^3");
    if run_git(repo, &["rev-parse", "-q", "--verify", &u], c).is_ok() {
        let names = run_git(repo, &["ls-tree", "-r", "-z", "--name-only", &u], c)?;
        files.extend(
            names
                .stdout
                .split('\0')
                .filter(|n| !n.is_empty())
                .map(|n| FileChange {
                    path: n.into(),
                    old_path: None,
                    status: FileStatus::Untracked,
                }),
        );
    }
    Ok(files)
}

pub fn stash_file_diff(
    repo: &Path,
    hash: &str,
    f: &FileChange,
    c: &ConsoleLog,
) -> Result<FileDiff, GitError> {
    if f.status == FileStatus::Untracked {
        return Ok(make_diff(
            &f.path,
            String::new(),
            read_blob(repo, &format!("{hash}^3:{}", f.path), c)?,
        ));
    }
    let old = if f.status == FileStatus::Added {
        String::new()
    } else {
        read_blob(
            repo,
            &format!("{hash}^1:{}", f.old_path.as_deref().unwrap_or(&f.path)),
            c,
        )?
    };
    let new = if f.status == FileStatus::Deleted {
        String::new()
    } else {
        read_blob(repo, &format!("{hash}:{}", f.path), c)?
    };
    Ok(make_diff(&f.path, old, new))
}

/// Brings one file from a stash into the working tree without ever overwriting local work:
/// tracked files go through an atomic patch apply (refused on conflict), untracked files are
/// only written when no file exists at that path.
pub fn apply_file(repo: &Path, hash: &str, f: &FileChange, c: &ConsoleLog) -> Result<(), GitError> {
    if f.status == FileStatus::Untracked {
        if repo.join(&f.path).symlink_metadata().is_ok() {
            return Err(GitError::Failed {
                code: 1,
                stderr: format!("{} already exists; move it away first", f.path),
            });
        }
        let src = format!("--source={hash}^3");
        return run_git(repo, &["restore", &src, "--worktree", "--", &f.path], c).map(|_| ());
    }
    let mut paths = vec![f.path.as_str()];
    paths.extend(f.old_path.as_deref());
    let mut args = vec![
        "diff",
        "--binary",
        "--no-color",
        "--no-ext-diff",
        "-M",
        "--src-prefix=a/",
        "--dst-prefix=b/",
    ];
    let range = [format!("{hash}^1"), hash.to_string()];
    args.extend(range.iter().map(String::as_str));
    args.push("--");
    args.extend(paths);
    let patch = run_git(repo, &args, c)?.stdout;
    // Plain apply is atomic: on any conflict nothing is written and the index is untouched.
    run_git_full(
        repo,
        &["apply", "--whitespace=nowarn"],
        &[],
        Some(patch.as_bytes()),
        c,
    )
    .map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::show::FileStatus;
    use crate::git::test_support::TempRepo;

    fn setup() -> TempRepo {
        let repo = TempRepo::new();
        repo.commit("a.txt", "a1\n", "first");
        repo.write("a.txt", b"a2\n");
        repo.git(&["stash", "push", "-q", "-m", "older one"]);
        repo.write("a.txt", b"a3\n");
        repo.write("new.txt", b"untracked\n");
        repo.git(&["stash", "push", "-q", "-u", "-m", "newer with untracked"]);
        repo
    }

    #[test]
    fn lists_stashes_newest_first() {
        let repo = setup();
        let list = list_stashes(repo.path(), &ConsoleLog::default()).unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].index, 0);
        assert_eq!(list[0].message, "newer with untracked");
        assert_eq!(list[0].branch, "main");
        assert_eq!(list[1].message, "older one");
        assert_eq!(list[0].hash.len(), 40);
    }

    #[test]
    fn stash_files_include_untracked() {
        let repo = setup();
        let c = ConsoleLog::default();
        let list = list_stashes(repo.path(), &c).unwrap();
        let files = stash_files(repo.path(), &list[0].hash, &c).unwrap();
        let mut got: Vec<(String, FileStatus)> = files
            .iter()
            .map(|f| (f.path.clone(), f.status.clone()))
            .collect();
        got.sort_by(|a, b| a.0.cmp(&b.0));
        assert_eq!(
            got,
            vec![
                ("a.txt".into(), FileStatus::Modified),
                ("new.txt".into(), FileStatus::Untracked)
            ]
        );
    }

    #[test]
    fn stash_file_diffs() {
        let repo = setup();
        let c = ConsoleLog::default();
        let h = list_stashes(repo.path(), &c).unwrap()[0].hash.clone();
        let files = stash_files(repo.path(), &h, &c).unwrap();
        let a = files.iter().find(|f| f.path == "a.txt").unwrap();
        let d = stash_file_diff(repo.path(), &h, a, &c).unwrap();
        assert_eq!((d.old_text.as_str(), d.new_text.as_str()), ("a1\n", "a3\n"));
        let n = files.iter().find(|f| f.path == "new.txt").unwrap();
        let d = stash_file_diff(repo.path(), &h, n, &c).unwrap();
        assert_eq!(
            (d.old_text.as_str(), d.new_text.as_str()),
            ("", "untracked\n")
        );
    }

    fn big(lines: &[(usize, &str)]) -> String {
        (1..=30)
            .map(|i| {
                lines
                    .iter()
                    .find(|(n, _)| *n == i)
                    .map(|(_, s)| format!("{s}\n"))
                    .unwrap_or(format!("line {i}\n"))
            })
            .collect()
    }

    #[test]
    fn apply_file_keeps_unrelated_local_edits() {
        let repo = TempRepo::new();
        repo.commit("f.txt", &big(&[]), "base");
        repo.write("f.txt", big(&[(2, "stashed")]).as_bytes());
        repo.git(&["stash", "push", "-q"]);
        repo.write("f.txt", big(&[(28, "local")]).as_bytes());
        let c = ConsoleLog::default();
        let h = list_stashes(repo.path(), &c).unwrap()[0].hash.clone();
        let f = FileChange {
            path: "f.txt".into(),
            old_path: None,
            status: FileStatus::Modified,
        };
        apply_file(repo.path(), &h, &f, &c).unwrap();
        assert_eq!(
            std::fs::read_to_string(repo.path().join("f.txt")).unwrap(),
            big(&[(2, "stashed"), (28, "local")])
        );
    }

    #[test]
    fn apply_file_refuses_conflicting_edits_without_touching_them() {
        let repo = TempRepo::new();
        repo.commit("f.txt", &big(&[]), "base");
        repo.write("f.txt", big(&[(2, "stashed")]).as_bytes());
        repo.git(&["stash", "push", "-q"]);
        repo.write("f.txt", big(&[(2, "local")]).as_bytes());
        let c = ConsoleLog::default();
        let h = list_stashes(repo.path(), &c).unwrap()[0].hash.clone();
        let f = FileChange {
            path: "f.txt".into(),
            old_path: None,
            status: FileStatus::Modified,
        };
        assert!(apply_file(repo.path(), &h, &f, &c).is_err());
        assert_eq!(
            std::fs::read_to_string(repo.path().join("f.txt")).unwrap(),
            big(&[(2, "local")])
        );
    }

    #[test]
    fn apply_untracked_file_restores_it_unstaged_but_never_overwrites() {
        let repo = setup();
        let c = ConsoleLog::default();
        let h = list_stashes(repo.path(), &c).unwrap()[0].hash.clone();
        let f = FileChange {
            path: "new.txt".into(),
            old_path: None,
            status: FileStatus::Untracked,
        };
        apply_file(repo.path(), &h, &f, &c).unwrap();
        assert_eq!(
            std::fs::read_to_string(repo.path().join("new.txt")).unwrap(),
            "untracked\n"
        );
        assert!(
            crate::git::status::status(repo.path(), &c)
                .unwrap()
                .staged
                .is_empty()
        );
        repo.write("new.txt", b"mine\n");
        assert!(apply_file(repo.path(), &h, &f, &c).is_err());
        assert_eq!(
            std::fs::read_to_string(repo.path().join("new.txt")).unwrap(),
            "mine\n"
        );
    }

    #[test]
    fn no_stashes_is_empty() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "x");
        assert!(
            list_stashes(repo.path(), &ConsoleLog::default())
                .unwrap()
                .is_empty()
        );
    }
}
