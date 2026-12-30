use serde::Serialize;
use std::collections::VecDeque;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};
use ts_rs::TS;

const CONSOLE_CAP: usize = 500;

#[derive(Debug, Clone)]
pub struct GitOutput {
    pub stdout: String,
    pub stderr: String,
    pub code: i32,
}

#[derive(Debug, thiserror::Error)]
pub enum GitError {
    #[error("git exited with {code}: {stderr}")]
    Failed { code: i32, stderr: String },
    #[error("could not run git: {0}")]
    Spawn(String),
}

impl From<GitError> for String {
    fn from(e: GitError) -> String {
        match e {
            GitError::Failed { stderr, code } => {
                let s = stderr.trim();
                if s.is_empty() {
                    format!("git exited with {code}")
                } else {
                    s.to_string()
                }
            }
            GitError::Spawn(s) => format!("Could not run git: {s}"),
        }
    }
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct ConsoleEntry {
    pub args: Vec<String>,
    pub code: i32,
    pub stderr: String,
    #[ts(type = "number")]
    pub started_at_ms: i64,
    pub duration_ms: u32,
}

#[derive(Default)]
pub struct ConsoleLog(Mutex<VecDeque<ConsoleEntry>>);

impl ConsoleLog {
    pub fn push(&self, entry: ConsoleEntry) {
        let mut q = self.0.lock().unwrap();
        if q.len() == CONSOLE_CAP {
            q.pop_front();
        }
        q.push_back(entry);
    }

    pub fn clear(&self) {
        self.0.lock().unwrap().clear();
    }

    pub fn entries(&self) -> Vec<ConsoleEntry> {
        self.0.lock().unwrap().iter().cloned().collect()
    }
}

/// Runs `git <args>` in `repo`, recording the call in `console`.
pub fn run_git(repo: &Path, args: &[&str], console: &ConsoleLog) -> Result<GitOutput, GitError> {
    run_git_env(repo, args, &[], console)
}

/// Like `run_git`, with extra environment variables.
pub fn run_git_env(
    repo: &Path,
    args: &[&str],
    env: &[(&str, &str)],
    console: &ConsoleLog,
) -> Result<GitOutput, GitError> {
    run_git_full(repo, args, env, None, console)
}

/// Runs git with extra env and optional stdin.
pub fn run_git_full(
    repo: &Path,
    args: &[&str],
    env: &[(&str, &str)],
    stdin: Option<&[u8]>,
    console: &ConsoleLog,
) -> Result<GitOutput, GitError> {
    let started_at_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| i64::try_from(d.as_millis()).unwrap_or(i64::MAX));
    let t = Instant::now();
    let mut cmd = Command::new("git");
    cmd.current_dir(repo)
        .args(args)
        .env("GIT_TERMINAL_PROMPT", "0")
        // File names from the UI are literal paths, never globs (`[id].tsx` must not match `i.tsx`).
        .env("GIT_LITERAL_PATHSPECS", "1")
        .env("LC_ALL", "C");
    for (k, v) in env {
        cmd.env(k, v);
    }
    let out = match stdin {
        None => cmd.stdin(Stdio::null()).output(),
        Some(input) => {
            use std::io::Write;
            let mut child = cmd
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .spawn()
                .map_err(|e| GitError::Spawn(e.to_string()))?;
            child
                .stdin
                .take()
                .unwrap()
                .write_all(input)
                .map_err(|e| GitError::Spawn(e.to_string()))?;
            child.wait_with_output()
        }
    }
    .map_err(|e| GitError::Spawn(e.to_string()))?;
    let code = out.status.code().unwrap_or(-1);
    let stderr = String::from_utf8_lossy(&out.stderr).into_owned();
    console.push(ConsoleEntry {
        args: args.iter().map(std::string::ToString::to_string).collect(),
        code,
        stderr: stderr.clone(),
        started_at_ms,
        duration_ms: u32::try_from(t.elapsed().as_millis()).unwrap_or(u32::MAX),
    });
    if code != 0 {
        return Err(GitError::Failed { code, stderr });
    }
    Ok(GitOutput {
        stdout: String::from_utf8_lossy(&out.stdout).into_owned(),
        stderr,
        code,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::test_support::TempRepo;

    #[test]
    fn runs_git_and_records_console() {
        let repo = TempRepo::new();
        let console = ConsoleLog::default();
        let out = run_git(
            repo.path(),
            &["rev-parse", "--is-inside-work-tree"],
            &console,
        )
        .unwrap();
        assert_eq!(out.stdout, "true\n");
        let entries = console.entries();
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].args, vec!["rev-parse", "--is-inside-work-tree"]);
        assert_eq!(entries[0].code, 0);
    }

    #[test]
    fn failure_is_error_and_still_recorded() {
        let dir = tempfile::TempDir::new().unwrap();
        let console = ConsoleLog::default();
        let err = run_git(dir.path(), &["status"], &console).unwrap_err();
        assert!(matches!(err, GitError::Failed { code: 128, .. }), "{err:?}");
        assert_eq!(console.entries().len(), 1);
        assert_eq!(console.entries()[0].code, 128);
    }

    #[test]
    fn stdin_is_passed_to_git() {
        let repo = TempRepo::new();
        let console = ConsoleLog::default();
        let out = run_git_full(
            repo.path(),
            &["hash-object", "--stdin"],
            &[],
            Some(b"hello\n"),
            &console,
        )
        .unwrap();
        assert_eq!(
            out.stdout.trim(),
            "ce013625030ba8dba906f756967f9e9ca394464a"
        );
    }

    #[test]
    fn console_caps_at_500() {
        let console = ConsoleLog::default();
        for i in 0..501 {
            console.push(ConsoleEntry {
                args: vec![i.to_string()],
                code: 0,
                stderr: String::new(),
                started_at_ms: 0,
                duration_ms: 0,
            });
        }
        let e = console.entries();
        assert_eq!(e.len(), 500);
        assert_eq!(e[0].args, vec!["1"]);
    }
}
