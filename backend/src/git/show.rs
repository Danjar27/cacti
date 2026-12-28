use crate::git::{ConsoleLog, GitError, run_git};
use serde::{Deserialize, Serialize};
use std::path::Path;
use ts_rs::TS;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub enum FileStatus {
    Added,
    Modified,
    Deleted,
    Renamed,
    Copied,
    TypeChanged,
    Untracked,
    Conflicted,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct FileChange {
    pub path: String,
    pub old_path: Option<String>,
    pub status: FileStatus,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct CommitDetails {
    pub hash: String,
    pub message: String,
    pub author_name: String,
    pub author_email: String,
    pub committer_name: String,
    #[ts(type = "number")]
    pub timestamp: i64,
    pub files: Vec<FileChange>,
    pub contained_in: Vec<String>,
    pub lines: Vec<LineChange>,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct FileDiff {
    pub path: String,
    pub old_text: String,
    pub new_text: String,
    pub binary: bool,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct FileText {
    pub text: String,
    pub binary: bool,
}

/// A file in the Files tab; `untracked` covers new and gitignored paths.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct TreeFile {
    pub path: String,
    pub untracked: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct BlameLine {
    pub hash: String,
    pub author: String,
    #[ts(type = "number")]
    pub time: i64,
    pub summary: String,
    pub committed: bool,
}

/// Who last changed each line of the working copy. Empty when git cannot blame the file.
pub fn file_blame(
    repo: &Path,
    path: &str,
    console: &ConsoleLog,
) -> Result<Vec<BlameLine>, GitError> {
    let out = match run_git(repo, &["blame", "--porcelain", "--", path], console) {
        Ok(o) => o,
        Err(GitError::Failed { .. }) => return Ok(vec![]),
        Err(e) => return Err(e),
    };
    Ok(parse_blame(&out.stdout))
}

/// Porcelain output: a header per line, with the commit's details only on its first appearance.
fn parse_blame(raw: &str) -> Vec<BlameLine> {
    let mut commits: std::collections::HashMap<&str, BlameLine> = std::collections::HashMap::new();
    let mut order: Vec<&str> = vec![];
    let mut current = "";
    for line in raw.lines() {
        if line.starts_with('\t') {
            order.push(current);
        } else if let Some(v) = line.strip_prefix("author ") {
            if let Some(c) = commits.get_mut(current) {
                c.author = v.into();
            }
        } else if let Some(v) = line.strip_prefix("author-time ") {
            if let Some(c) = commits.get_mut(current) {
                c.time = v.parse().unwrap_or(0);
            }
        } else if let Some(v) = line.strip_prefix("summary ") {
            if let Some(c) = commits.get_mut(current) {
                c.summary = v.into();
            }
        } else if let Some(h) = line
            .split(' ')
            .next()
            .filter(|h| h.len() == 40 && h.bytes().all(|b| b.is_ascii_hexdigit()))
        {
            current = h;
            commits.entry(h).or_insert_with(|| BlameLine {
                hash: h.to_string(),
                author: String::new(),
                time: 0,
                summary: String::new(),
                committed: h.bytes().any(|b| b != b'0'),
            });
        }
    }
    order
        .iter()
        .filter_map(|h| commits.get(h).cloned())
        .collect()
}

/// Folders that tools generate: listed, but never opened.
// ponytail: a fixed list of names, make it a setting if projects need their own.
const GENERATED: &[&str] = &[
    "node_modules",
    "dist",
    "build",
    "out",
    "target",
    "coverage",
    "vendor",
    "gen",
    "__pycache__",
    "venv",
    ".venv",
    ".next",
    ".nuxt",
    ".svelte-kit",
    ".turbo",
    ".cache",
    ".gradle",
    "Pods",
    "DerivedData",
];

/// An ignored folder, which git reports collapsed (`docs/`), becomes the files inside it.
/// Generated folders and nested repositories stay closed.
fn expand_ignored(repo: &Path, path: String) -> Vec<String> {
    let Some(dir) = path.strip_suffix('/') else {
        return vec![path];
    };
    let name = dir.rsplit('/').next().unwrap_or(dir);
    let full = repo.join(dir);
    if GENERATED.contains(&name) || full.join(".git").exists() {
        return vec![path];
    }
    let children: Vec<String> = std::fs::read_dir(full)
        .into_iter()
        .flatten()
        .flatten()
        .flat_map(|e| {
            let child = format!("{path}{}", e.file_name().to_string_lossy());
            // A symlink counts as a file, so the walk cannot loop.
            if e.file_type().is_ok_and(|t| t.is_dir()) {
                expand_ignored(repo, format!("{child}/"))
            } else {
                vec![child]
            }
        })
        .collect();
    // An empty folder keeps its own entry, so it still shows.
    if children.is_empty() {
        vec![path]
    } else {
        children
    }
}

/// Every file in the working tree: tracked, untracked, then ignored (`.env`, `node_modules`), so
/// search lists the project's own files before the ignored ones.
pub fn tree_files(repo: &Path, console: &ConsoleLog) -> Result<Vec<TreeFile>, GitError> {
    let list = |extra: &[&str]| -> Result<Vec<String>, GitError> {
        let mut args = vec!["ls-files", "-z"];
        args.extend(extra);
        let out = match run_git(repo, &args, console) {
            Ok(o) => o,
            // Not listable (e.g. no repository yet): nothing to show.
            Err(GitError::Failed { .. }) => return Ok(vec![]),
            Err(e) => return Err(e),
        };
        Ok(out
            .stdout
            .split('\0')
            // Tracked files deleted from disk are still in the index.
            .filter(|n| !n.is_empty() && repo.join(n).exists())
            .map(String::from)
            .collect())
    };
    let entries = |paths: Vec<String>, untracked: bool| {
        paths
            .into_iter()
            .map(move |path| TreeFile { path, untracked })
    };
    let mut files: Vec<TreeFile> = entries(list(&["--cached"])?, false)
        .chain(entries(list(&["--others", "--exclude-standard"])?, true))
        .collect();
    files.sort_by(|a, b| a.path.cmp(&b.path));
    files.dedup_by(|a, b| a.path == b.path);
    let mut ignored = list(&["--others", "--ignored", "--exclude-standard", "--directory"])?;
    ignored.sort();
    // Git can report a folder and one inside it (`gen/`, `gen/schemas/`): the outer one decides.
    ignored.dedup_by(|next, kept| kept.ends_with('/') && next.starts_with(kept.as_str()));
    ignored = ignored
        .into_iter()
        .flat_map(|path| expand_ignored(repo, path))
        .collect();
    ignored.sort();
    files.extend(entries(ignored, true));
    Ok(files)
}

/// One line of a file that contains the searched text.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct TextHit {
    pub path: String,
    pub line: u32,
    pub text: String,
}

const MAX_HITS: usize = 200;

/// Lines containing `query` (case-insensitive, literal) in tracked and untracked files. Capped,
/// so a common word stays quick.
pub fn search_text(
    repo: &Path,
    query: &str,
    console: &ConsoleLog,
) -> Result<Vec<TextHit>, GitError> {
    let args = [
        "grep",
        "-z",
        "-n",
        "-I",
        "-i",
        "-F",
        "--untracked",
        "-e",
        query,
    ];
    let out = match run_git(repo, &args, console) {
        Ok(o) => o,
        // Exit 1 means no match.
        Err(GitError::Failed { .. }) => return Ok(vec![]),
        Err(e) => return Err(e),
    };
    Ok(out
        .stdout
        .lines()
        .filter_map(|l| {
            let mut p = l.splitn(3, '\0');
            let (path, line, text) = (p.next()?, p.next()?, p.next()?);
            Some(TextHit {
                path: path.into(),
                line: line.parse().ok()?,
                text: text.trim().chars().take(200).collect(),
            })
        })
        .take(MAX_HITS)
        .collect())
}

/// A file's current content: the working copy, or HEAD's version when it is gone from disk.
pub fn file_at_head(repo: &Path, path: &str, console: &ConsoleLog) -> Result<FileText, GitError> {
    let text = match std::fs::read(repo.join(path)) {
        Ok(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
        Err(_) => read_blob(repo, &format!("HEAD:{path}"), console)?,
    };
    let binary = is_binary(&text);
    Ok(FileText {
        text: if binary { String::new() } else { text },
        binary,
    })
}

pub fn status_from_letter(c: char) -> FileStatus {
    match c {
        'A' => FileStatus::Added,
        'D' => FileStatus::Deleted,
        'R' => FileStatus::Renamed,
        'C' => FileStatus::Copied,
        'T' => FileStatus::TypeChanged,
        'U' => FileStatus::Conflicted,
        _ => FileStatus::Modified,
    }
}

/// Parses `--name-status -z` output.
pub fn parse_name_status_z(raw: &str) -> Vec<FileChange> {
    let mut toks = raw.split('\0').filter(|t| !t.is_empty());
    let mut out = Vec::new();
    while let Some(st) = toks.next() {
        let status = status_from_letter(st.chars().next().unwrap_or('M'));
        let Some(first) = toks.next() else { break };
        if matches!(status, FileStatus::Renamed | FileStatus::Copied) {
            let Some(second) = toks.next() else { break };
            out.push(FileChange {
                path: second.into(),
                old_path: Some(first.into()),
                status,
            });
        } else {
            out.push(FileChange {
                path: first.into(),
                old_path: None,
                status,
            });
        }
    }
    out
}

/// Lines a file has gained and lost.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct LineChange {
    pub path: String,
    pub added: u32,
    pub removed: u32,
}

/// Parses `--numstat -z`. A rename leaves the path empty and follows with the old and new names.
pub fn parse_numstat(raw: &str) -> Vec<LineChange> {
    let mut tokens = raw.split('\0');
    let mut changes = Vec::new();
    while let Some(token) = tokens.next() {
        let mut fields = token.splitn(3, '\t');
        let (Some(added), Some(removed), Some(path)) =
            (fields.next(), fields.next(), fields.next())
        else {
            continue;
        };
        let path = if path.is_empty() {
            tokens.next();
            tokens.next().unwrap_or("")
        } else {
            path
        };
        // Binary files report `-` for both counts.
        if let (Ok(added), Ok(removed)) = (added.parse(), removed.parse()) {
            changes.push(LineChange {
                path: path.into(),
                added,
                removed,
            });
        }
    }
    changes
}

pub fn commit_details(
    repo: &Path,
    hash: &str,
    console: &ConsoleLog,
) -> Result<CommitDetails, GitError> {
    let meta = run_git(
        repo,
        &[
            "show",
            "-s",
            "--format=%an%x1f%ae%x1f%cn%x1f%at%x1f%B",
            hash,
        ],
        console,
    )?;
    let f: Vec<&str> = meta.stdout.splitn(5, '\x1f').collect();
    let get = |i: usize| f.get(i).copied().unwrap_or("").to_string();
    let files = run_git(
        repo,
        &[
            "diff-tree",
            "-r",
            "-z",
            "-M",
            "--root",
            "--no-commit-id",
            "--name-status",
            "--diff-merges=first-parent",
            hash,
        ],
        console,
    )?;
    let numstat = run_git(
        repo,
        &[
            "diff-tree",
            "-r",
            "-z",
            "-M",
            "--root",
            "--no-commit-id",
            "--numstat",
            "--diff-merges=first-parent",
            hash,
        ],
        console,
    )?;
    let contained = run_git(
        repo,
        &[
            "branch",
            "-a",
            "--contains",
            hash,
            "--format=%(refname:short)",
        ],
        console,
    )?;
    Ok(CommitDetails {
        hash: hash.into(),
        lines: parse_numstat(&numstat.stdout),
        message: get(4).trim_end().to_string(),
        author_name: get(0),
        author_email: get(1),
        committer_name: get(2),
        timestamp: get(3).parse().unwrap_or(0),
        files: parse_name_status_z(&files.stdout),
        contained_in: contained
            .stdout
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty() && !l.ends_with("/HEAD") && !l.starts_with('('))
            .map(String::from)
            .collect(),
    })
}

/// Reads `git show <spec>`; a missing object yields empty text.
pub fn read_blob(repo: &Path, spec: &str, console: &ConsoleLog) -> Result<String, GitError> {
    match run_git(repo, &["show", spec], console) {
        Ok(o) => Ok(o.stdout),
        Err(GitError::Failed { .. }) => Ok(String::new()),
        Err(e) => Err(e),
    }
}

pub fn is_binary(s: &str) -> bool {
    s.bytes().take(8000).any(|b| b == 0)
}

pub fn make_diff(path: &str, old_text: String, new_text: String) -> FileDiff {
    if is_binary(&old_text) || is_binary(&new_text) {
        return FileDiff {
            path: path.into(),
            old_text: String::new(),
            new_text: String::new(),
            binary: true,
        };
    }
    FileDiff {
        path: path.into(),
        old_text,
        new_text,
        binary: false,
    }
}

pub fn file_diff(
    repo: &Path,
    hash: &str,
    change: &FileChange,
    console: &ConsoleLog,
) -> Result<FileDiff, GitError> {
    let old_path = change.old_path.as_deref().unwrap_or(&change.path);
    let old = if change.status == FileStatus::Added {
        String::new()
    } else {
        read_blob(repo, &format!("{hash}^:{old_path}"), console)?
    };
    let new = if change.status == FileStatus::Deleted {
        String::new()
    } else {
        read_blob(repo, &format!("{hash}:{}", change.path), console)?
    };
    Ok(make_diff(&change.path, old, new))
}

#[cfg(test)]
mod tests {
    #[test]
    fn numstat_reads_renames_and_skips_binaries() {
        let raw = "2\t1\ta.txt\0-\t-\tbin\x000\t3\t\0old.txt\0new.txt\0";
        let found: Vec<_> = super::parse_numstat(raw)
            .into_iter()
            .map(|f| (f.path, f.added, f.removed))
            .collect();
        assert_eq!(found, [("a.txt".into(), 2, 1), ("new.txt".into(), 0, 3)]);
    }

    use super::*;
    use crate::git::ConsoleLog;
    use crate::git::test_support::TempRepo;

    #[test]
    fn finds_text_in_tracked_and_untracked_files() {
        let repo = TempRepo::new();
        let c = ConsoleLog::default();
        repo.commit("a.txt", "one\nNeedle here\n", "first");
        repo.write("new.txt", b"x\nmy needle\n");
        let hits = search_text(repo.path(), "needle", &c).unwrap();
        let seen: Vec<_> = hits.iter().map(|h| (h.path.as_str(), h.line)).collect();
        assert_eq!(seen, [("a.txt", 2), ("new.txt", 2)]);
        assert!(search_text(repo.path(), "absent", &c).unwrap().is_empty());
    }

    #[test]
    fn lists_and_reads_files_at_head() {
        let repo = TempRepo::new();
        let c = ConsoleLog::default();
        assert!(tree_files(repo.path(), &c).unwrap().is_empty());
        repo.commit("a.txt", "one", "first");
        repo.commit("dir/b.txt", "two", "second");
        repo.write("a.txt", b"uncommitted");
        repo.write("new.txt", b"fresh");
        repo.write(".gitignore", b".env\n");
        repo.write(".env", b"SECRET=1");
        std::fs::remove_file(repo.path().join("dir/b.txt")).unwrap();
        let files = tree_files(repo.path(), &c).unwrap();
        let seen: Vec<_> = files
            .iter()
            .map(|f| (f.path.as_str(), f.untracked))
            .collect();
        assert_eq!(
            seen,
            [
                (".gitignore", true),
                ("a.txt", false),
                ("new.txt", true),
                (".env", true)
            ]
        );
        let a = file_at_head(repo.path(), "a.txt", &c).unwrap();
        assert_eq!((a.text.as_str(), a.binary), ("uncommitted", false));
        let b = file_at_head(repo.path(), "dir/b.txt", &c).unwrap();
        assert_eq!(b.text, "two");
    }

    #[test]
    fn opens_ignored_folders_unless_generated() {
        let repo = TempRepo::new();
        repo.write(".gitignore", b"docs/\nnode_modules/\n/gen/schemas\n");
        repo.write("gen/schemas/s.json", b"s");
        repo.write("docs/a/note.md", b"n");
        repo.write("docs/node_modules/x.js", b"x");
        repo.write("node_modules/y.js", b"y");
        let files = tree_files(repo.path(), &ConsoleLog::default()).unwrap();
        let seen: Vec<_> = files.iter().map(|f| f.path.as_str()).collect();
        assert_eq!(
            seen,
            [
                ".gitignore",
                "docs/a/note.md",
                "docs/node_modules/",
                "gen/",
                "node_modules/"
            ]
        );
    }

    #[test]
    fn blames_committed_and_uncommitted_lines() {
        let repo = TempRepo::new();
        let c = ConsoleLog::default();
        repo.commit("a.txt", "one\ntwo\n", "first");
        repo.write("a.txt", b"one\ntwo\nthree\n");
        let lines = file_blame(repo.path(), "a.txt", &c).unwrap();
        assert_eq!(lines.len(), 3);
        assert_eq!(
            (lines[0].author.as_str(), lines[0].summary.as_str()),
            ("Test User", "first")
        );
        assert_eq!(lines[0].hash, lines[1].hash);
        assert_eq!(lines[0].hash.len(), 40);
        assert!(lines[0].committed && !lines[2].committed);
        assert!(
            file_blame(repo.path(), "missing.txt", &c)
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn details_message_and_files() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "1", "first");
        repo.commit("gone.txt", "x", "second");
        repo.write("a.txt", b"2");
        repo.write("dir/new file ü.txt", b"n");
        std::fs::remove_file(repo.path().join("gone.txt")).unwrap();
        let h = repo.commit("a.txt", "2", "Subject line\n\nBody line one\nBody line two");
        let d = commit_details(repo.path(), &h, &ConsoleLog::default()).unwrap();
        assert_eq!(
            d.message.trim_end(),
            "Subject line\n\nBody line one\nBody line two"
        );
        assert_eq!(d.author_name, "Test User");
        let mut files: Vec<(String, FileStatus)> = d
            .files
            .iter()
            .map(|f| (f.path.clone(), f.status.clone()))
            .collect();
        files.sort_by(|a, b| a.0.cmp(&b.0));
        assert_eq!(
            files,
            vec![
                ("a.txt".into(), FileStatus::Modified),
                ("dir/new file ü.txt".into(), FileStatus::Added),
                ("gone.txt".into(), FileStatus::Deleted),
            ]
        );
        assert_eq!(d.contained_in, vec!["main"]);
    }

    #[test]
    fn rename_detected() {
        let repo = TempRepo::new();
        repo.commit("old.txt", "same content here\nline2\nline3\n", "first");
        repo.git(&["mv", "old.txt", "new.txt"]);
        repo.git(&["commit", "-q", "-m", "rename"]);
        let h = repo.git(&["rev-parse", "HEAD"]).trim().to_string();
        let d = commit_details(repo.path(), &h, &ConsoleLog::default()).unwrap();
        assert_eq!(d.files.len(), 1);
        assert_eq!(d.files[0].status, FileStatus::Renamed);
        assert_eq!(d.files[0].path, "new.txt");
        assert_eq!(d.files[0].old_path.as_deref(), Some("old.txt"));
    }

    #[test]
    fn root_commit_files() {
        let repo = TempRepo::new();
        repo.write("b.txt", b"b");
        let h = repo.commit("a.txt", "a", "root");
        let d = commit_details(repo.path(), &h, &ConsoleLog::default()).unwrap();
        assert_eq!(d.files.len(), 2);
        assert!(d.files.iter().all(|f| f.status == FileStatus::Added));
    }

    #[test]
    fn file_diff_texts() {
        let repo = TempRepo::new();
        repo.commit("a.txt", "old\n", "first");
        repo.write("b.txt", b"new file\n");
        let h = repo.commit("a.txt", "new\n", "second");
        let c = ConsoleLog::default();
        let d = commit_details(repo.path(), &h, &c).unwrap();
        let a = d.files.iter().find(|f| f.path == "a.txt").unwrap();
        let fd = file_diff(repo.path(), &h, a, &c).unwrap();
        assert_eq!(
            (fd.old_text.as_str(), fd.new_text.as_str()),
            ("old\n", "new\n")
        );
        let b = d.files.iter().find(|f| f.path == "b.txt").unwrap();
        let fd = file_diff(repo.path(), &h, b, &c).unwrap();
        assert_eq!(
            (fd.old_text.as_str(), fd.new_text.as_str()),
            ("", "new file\n")
        );
        assert!(!fd.binary);
    }

    #[test]
    fn binary_file_flagged() {
        let repo = TempRepo::new();
        repo.write("bin.dat", &[0, 159, 146, 150]);
        let h = repo.commit("a.txt", "a", "bin");
        let c = ConsoleLog::default();
        let d = commit_details(repo.path(), &h, &c).unwrap();
        let f = d.files.iter().find(|f| f.path == "bin.dat").unwrap();
        let fd = file_diff(repo.path(), &h, f, &c).unwrap();
        assert!(fd.binary);
        assert_eq!(fd.new_text, "");
    }
}
