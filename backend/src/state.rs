use crate::git::graph::{GraphRow, LaneState, layout};
use crate::git::log::{Commit, load_log};
use crate::git::refs::{HeadInfo, head_info, worktree_of};
use crate::git::{ConsoleLog, run_git};
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use ts_rs::TS;

const RECENT_MAX: usize = 10;

#[derive(Default)]
pub struct AppState {
    pub repo: Mutex<Option<PathBuf>>,
    /// Lane state plus how many log rows it has consumed.
    /// Graph layout so far: lane state, rows laid out, and the branch filter it was built for.
    pub lanes: Mutex<(LaneState, usize, Option<String>)>,
    pub console: ConsoleLog,
}

/// One `AppState` per UI tab, created on first use, so tabs keep separate repositories and consoles.
#[derive(Default)]
pub struct Tabs(Mutex<HashMap<String, Arc<AppState>>>);

impl Tabs {
    pub fn get(&self, tab: &str) -> Arc<AppState> {
        self.0
            .lock()
            .unwrap()
            .entry(tab.into())
            .or_default()
            .clone()
    }

    pub fn remove(&self, tab: &str) {
        self.0.lock().unwrap().remove(tab);
    }
}

impl AppState {
    pub fn repo_path(&self) -> Result<PathBuf, String> {
        self.repo
            .lock()
            .unwrap()
            .clone()
            .ok_or_else(|| "No repository open".to_string())
    }
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct RepoInfo {
    pub root: String,
    pub name: String,
    pub head: HeadInfo,
}

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, export_to = "../../frontend/bindings/")]
pub struct LogRow {
    pub commit: Commit,
    pub graph: GraphRow,
}

pub fn repo_info(root: &Path, st: &AppState) -> Result<RepoInfo, String> {
    Ok(RepoInfo {
        root: root.to_string_lossy().into_owned(),
        name: root
            .file_name()
            .map_or_default(|n| n.to_string_lossy().into_owned()),
        head: head_info(root, &st.console)?,
    })
}

pub fn open_repo_at(path: &Path, st: &AppState) -> Result<RepoInfo, String> {
    let not_repo = || format!("Not a Git repository: {}", path.display());
    if !path.is_dir() {
        return Err(not_repo());
    }
    let out =
        run_git(path, &["rev-parse", "--show-toplevel"], &st.console).map_err(|_| not_repo())?;
    let root = PathBuf::from(out.stdout.trim());
    *st.repo.lock().unwrap() = Some(root.clone());
    *st.lanes.lock().unwrap() = (LaneState::default(), 0, None);
    repo_info(&root, st)
}

/// Returns log rows [skip, skip+limit) with graph layout. Pages are expected in order;
/// any other request recomputes the layout from the top.
pub fn get_log_rows(
    st: &AppState,
    branch: Option<&str>,
    skip: usize,
    limit: usize,
) -> Result<Vec<LogRow>, String> {
    let repo = st.repo_path()?;
    let mut lanes = st.lanes.lock().unwrap();
    // ponytail: out-of-order pages relayout from row 0; fine while pages are requested sequentially
    let same = skip == lanes.1 && skip != 0 && lanes.2.as_deref() == branch;
    let (from, take) = if same {
        (skip, limit)
    } else {
        (0, skip + limit)
    };
    if from == 0 {
        *lanes = (LaneState::default(), 0, branch.map(String::from));
    }
    let commits = load_log(&repo, branch, from, take, &st.console)?;
    let rows = layout(&mut lanes.0, &commits);
    lanes.1 = from + commits.len();
    Ok(commits
        .into_iter()
        .zip(rows)
        .skip(skip - from)
        .map(|(commit, graph)| LogRow { commit, graph })
        .collect())
}

fn changelist_file(dir: &Path, root: &Path) -> PathBuf {
    let name: String = root
        .to_string_lossy()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
        .collect();
    dir.join("changelists").join(format!("{name}.json"))
}

/// Changelists are app-side groupings, stored per repository as opaque JSON owned by the UI.
pub fn load_changelists(dir: &Path, root: &Path) -> serde_json::Value {
    std::fs::read_to_string(changelist_file(dir, root))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(serde_json::Value::Null)
}

pub fn save_changelists(dir: &Path, root: &Path, data: &serde_json::Value) {
    let f = changelist_file(dir, root);
    let _ = std::fs::create_dir_all(f.parent().unwrap());
    let _ = std::fs::write(f, data.to_string());
}

fn recent_file(dir: &Path) -> PathBuf {
    dir.join("recent.json")
}

pub fn load_recent(dir: &Path) -> Vec<String> {
    std::fs::read_to_string(recent_file(dir))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

pub fn push_recent(dir: &Path, root: &str) -> Vec<String> {
    let mut list = load_recent(dir);
    list.retain(|r| r != root);
    list.insert(0, root.to_string());
    list.truncate(RECENT_MAX);
    save_recent(dir, list)
}

/// The recent projects worth offering: folders still on disk that aren't another project's worktree.
pub fn openable(mut list: Vec<String>) -> Vec<String> {
    list.retain(|p| Path::new(p).exists() && worktree_of(Path::new(p)).is_none());
    list
}

/// Drops `root` from the list; the folder itself is untouched.
pub fn forget_recent(dir: &Path, root: &str) -> Vec<String> {
    let mut list = load_recent(dir);
    list.retain(|r| r != root);
    save_recent(dir, list)
}

fn save_recent(dir: &Path, list: Vec<String>) -> Vec<String> {
    let _ = std::fs::create_dir_all(dir);
    let _ = std::fs::write(
        recent_file(dir),
        serde_json::to_string(&list).unwrap_or_default(),
    );
    list
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn openable_drops_missing_folders_and_worktrees() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        std::fs::create_dir_all(root.join("main/.git/worktrees/wt")).unwrap();
        std::fs::write(
            root.join("main/.git/worktrees/wt/HEAD"),
            "ref: refs/heads/x\n",
        )
        .unwrap();
        std::fs::create_dir_all(root.join("wt")).unwrap();
        std::fs::write(root.join("wt/.git"), "gitdir: ../main/.git/worktrees/wt\n").unwrap();
        let at = |name: &str| root.join(name).to_string_lossy().into_owned();
        assert_eq!(
            openable(vec![at("main"), at("wt"), at("gone")]),
            vec![at("main")]
        );
    }
    use crate::git::test_support::TempRepo;

    #[test]
    fn open_subfolder_resolves_root() {
        let repo = TempRepo::new();
        repo.commit("sub/a.txt", "1", "first");
        let st = AppState::default();
        let info = open_repo_at(&repo.path().join("sub"), &st).unwrap();
        assert_eq!(
            std::fs::canonicalize(&info.root).unwrap(),
            std::fs::canonicalize(repo.path()).unwrap()
        );
        assert_eq!(
            info.name,
            repo.path().file_name().unwrap().to_string_lossy()
        );
    }

    #[test]
    fn tabs_keep_separate_repos() {
        let (a, b) = (TempRepo::new(), TempRepo::new());
        let tabs = Tabs::default();
        open_repo_at(a.path(), &tabs.get("1")).unwrap();
        assert_eq!(tabs.get("2").repo_path().unwrap_err(), "No repository open");
        open_repo_at(b.path(), &tabs.get("2")).unwrap();
        assert_ne!(tabs.get("1").repo_path(), tabs.get("2").repo_path());
        tabs.remove("1");
        assert!(tabs.get("1").repo_path().is_err());
    }

    #[test]
    fn open_non_repo_errors() {
        let dir = tempfile::TempDir::new().unwrap();
        let err = open_repo_at(dir.path(), &AppState::default()).unwrap_err();
        assert!(err.starts_with("Not a Git repository"), "{err}");
    }

    #[test]
    fn open_empty_repo_ok() {
        let repo = TempRepo::new();
        let st = AppState::default();
        let info = open_repo_at(repo.path(), &st).unwrap();
        assert_eq!(info.head.branch.as_deref(), Some("main"));
        assert!(get_log_rows(&st, None, 0, 100).unwrap().is_empty());
    }

    #[test]
    fn log_rows_page_with_graph() {
        let repo = TempRepo::new();
        for i in 0..4 {
            repo.commit("f", &i.to_string(), &format!("c{i}"));
        }
        let st = AppState::default();
        open_repo_at(repo.path(), &st).unwrap();
        let a = get_log_rows(&st, None, 0, 2).unwrap();
        let b = get_log_rows(&st, None, 2, 2).unwrap();
        assert_eq!(a.len() + b.len(), 4);
        assert!(b[1].graph.edges.is_empty());
        // skip 0 resets lane state: same result twice
        assert_eq!(get_log_rows(&st, None, 0, 2).unwrap()[0].graph, a[0].graph);
    }

    #[test]
    fn switching_branch_filter_mid_paging_relayouts() {
        let repo = TempRepo::new();
        for i in 0..3 {
            repo.commit("f", &i.to_string(), &format!("m{i}"));
        }
        repo.git(&["checkout", "-q", "-b", "side"]);
        repo.commit("g", "1", "s1");
        let st = AppState::default();
        open_repo_at(repo.path(), &st).unwrap();
        get_log_rows(&st, None, 0, 2).unwrap();
        // Same skip as the cached position, but a different filter: must start over for `main`.
        let rows = get_log_rows(&st, Some("main"), 2, 2).unwrap();
        assert_eq!(
            rows.iter()
                .map(|r| r.commit.subject.as_str())
                .collect::<Vec<_>>(),
            ["m0"]
        );
        assert_eq!(
            st.lanes.lock().unwrap().2.as_deref(),
            Some("main"),
            "layout must be rebuilt for the new filter"
        );
    }

    #[test]
    fn no_repo_is_error() {
        assert_eq!(
            get_log_rows(&AppState::default(), None, 0, 1).unwrap_err(),
            "No repository open"
        );
    }

    #[test]
    fn changelists_roundtrip_per_repo() {
        let dir = tempfile::TempDir::new().unwrap();
        assert!(load_changelists(dir.path(), Path::new("/a/repo")).is_null());
        let data = serde_json::json!({"lists": [{"name": "Experiments", "paths": ["x.txt"]}]});
        save_changelists(dir.path(), Path::new("/a/repo"), &data);
        assert_eq!(load_changelists(dir.path(), Path::new("/a/repo")), data);
        assert!(load_changelists(dir.path(), Path::new("/b/repo")).is_null());
    }

    #[test]
    fn recent_dedup_and_cap() {
        let dir = tempfile::TempDir::new().unwrap();
        for i in 0..11 {
            push_recent(dir.path(), &format!("/r{i}"));
        }
        let list = push_recent(dir.path(), "/r3");
        assert_eq!(list.len(), 10);
        assert_eq!(list[0], "/r3");
        assert_eq!(list.iter().filter(|r| *r == "/r3").count(), 1);
        assert_eq!(load_recent(dir.path()), list);
        let rest = forget_recent(dir.path(), "/r3");
        assert_eq!(rest, list[1..]);
        assert_eq!(load_recent(dir.path()), rest);
    }
}
