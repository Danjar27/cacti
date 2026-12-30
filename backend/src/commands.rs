//! One entry point for the UI: `dispatch(cmd, args)`. Tauri's `call` command and the
//! dev bridge both route through it, so there is a single list of commands.
use crate::git::{log, ops, rebase, refs, show, stash, status};
use crate::state::{self, AppState};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use std::path::Path;

fn arg<T: DeserializeOwned>(args: &Value, key: &str) -> Result<T, String> {
    serde_json::from_value(args.get(key).cloned().unwrap_or(Value::Null))
        .map_err(|e| format!("bad argument `{key}`: {e}"))
}

fn ok<T: serde::Serialize>(v: T) -> Result<Value, String> {
    serde_json::to_value(v).map_err(|e| e.to_string())
}

/// `data_dir` holds per-user app data (recent repos, changelists).
pub fn dispatch(st: &AppState, data_dir: &Path, cmd: &str, args: &Value) -> Result<Value, String> {
    let repo = || st.repo_path();
    let c = &st.console;
    match cmd {
        "open_repo" => {
            let info = state::open_repo_at(Path::new(&arg::<String>(args, "path")?), st)?;
            state::push_recent(data_dir, &info.root);
            ok(info)
        }
        "worktree_of" => ok(refs::worktree_of(Path::new(&arg::<String>(args, "path")?))),
        "recent_repos" => ok(state::openable(state::load_recent(data_dir))),
        "forget_recent" => ok(state::openable(state::forget_recent(
            data_dir,
            &arg::<String>(args, "path")?,
        ))),
        "init_repo" => ok(ops::init(Path::new(&arg::<String>(args, "path")?), c)?),
        "clone_repo" => {
            let askpass = ops::ensure_askpass(data_dir).ok();
            ok(ops::clone(
                &arg::<String>(args, "url")?,
                Path::new(&arg::<String>(args, "parent")?),
                askpass.as_deref(),
                c,
            )?)
        }
        "startup_path" => ok(std::env::args()
            .skip(1)
            .find(|a| !a.starts_with('-'))
            .or_else(|| std::env::var("CACTI_OPEN").ok())),
        "open_in" => {
            // Only known apps: the name is passed to `open -a`.
            let app = match arg::<String>(args, "app")?.as_str() {
                "cursor" => Some("Cursor"),
                "vscode" => Some("Visual Studio Code"),
                "webstorm" => Some("WebStorm"),
                "intellij" => Some("IntelliJ IDEA"),
                "finder" => None,
                other => return Err(format!("unknown app `{other}`")),
            };
            let mut target = repo()?;
            let file = arg::<Option<String>>(args, "path")?;
            if let Some(file) = &file {
                target.push(file);
                if !target.exists() {
                    return Err(format!("{file} is not on disk"));
                }
            }
            let mut cmd = std::process::Command::new("/usr/bin/open");
            if let Some(app) = app {
                cmd.args(["-a", app]);
            } else if file.is_some() {
                // Finder shows the file in its folder instead of launching whatever opens it.
                cmd.arg("-R");
            }
            let status = cmd.arg(target).status().map_err(|e| e.to_string())?;
            if !status.success() {
                return Err(format!("{} is not installed", app.unwrap_or("Finder")));
            }
            ok(())
        }
        "cli_missing" => ok(crate::cli::missing()),
        "install_cli" => ok(crate::cli::install()?),
        "get_repo_info" => ok(state::repo_info(&repo()?, st)?),
        "get_log" => ok(state::get_log_rows(
            st,
            arg::<Option<String>>(args, "branch")?.as_deref(),
            arg(args, "skip")?,
            arg(args, "limit")?,
        )?),
        "get_authors" => ok(log::authors(&repo()?, c)?),
        "get_path_log" => ok(log::path_log(
            &repo()?,
            &arg::<String>(args, "path")?,
            arg(args, "limit")?,
            c,
        )?),
        "get_refs" => ok(refs::list_refs(&repo()?, c)?),
        "get_worktrees" => ok(refs::list_worktrees(&repo()?, c)?),
        "get_head" => ok(refs::head_info(&repo()?, c)?),
        "get_commit_details" => ok(show::commit_details(
            &repo()?,
            &arg::<String>(args, "hash")?,
            c,
        )?),
        "get_file_diff" => ok(show::file_diff(
            &repo()?,
            &arg::<String>(args, "hash")?,
            &arg(args, "change")?,
            c,
        )?),
        "get_tree_files" => ok(show::tree_files(&repo()?, c)?),
        "search_text" => ok(show::search_text(
            &repo()?,
            &arg::<String>(args, "query")?,
            c,
        )?),
        "search_commits" => ok(log::search_commits(
            &repo()?,
            &arg::<String>(args, "query")?,
            c,
        )?),
        "get_file_text" => ok(show::file_at_head(
            &repo()?,
            &arg::<String>(args, "path")?,
            c,
        )?),
        "get_file_blame" => ok(show::file_blame(
            &repo()?,
            &arg::<String>(args, "path")?,
            c,
        )?),
        "get_console" => ok(c.entries()),
        "clear_console" => {
            c.clear();
            ok(())
        }
        // Changes
        "get_status" => ok(status::status(&repo()?, c)?),
        "get_line_changes" => ok(status::line_changes(&repo()?, c)?),
        "get_op" => ok(ops::current_op(&repo()?, c)?),
        "get_working_diff" => ok(status::working_file_diff(
            &repo()?,
            &arg::<String>(args, "path")?,
            arg::<Option<String>>(args, "oldPath")?.as_deref(),
            arg(args, "staged")?,
            c,
        )?),
        "get_hunks" => ok(status::working_hunks(
            &repo()?,
            &arg::<String>(args, "path")?,
            arg(args, "staged")?,
            c,
        )?),
        "stage" => ok(status::stage(
            &repo()?,
            &arg::<Vec<String>>(args, "paths")?,
            c,
        )?),
        "unstage" => ok(status::unstage(
            &repo()?,
            &arg::<Vec<String>>(args, "paths")?,
            c,
        )?),
        "stage_hunk" => ok(status::stage_hunk(
            &repo()?,
            &arg::<String>(args, "path")?,
            arg(args, "index")?,
            arg(args, "staged")?,
            c,
        )?),
        "discard" => ok(status::discard(
            &repo()?,
            &arg::<Vec<show::FileChange>>(args, "files")?,
            c,
        )?),
        "commit" => ok(status::commit(
            &repo()?,
            &arg::<String>(args, "message")?,
            arg(args, "amend")?,
            c,
        )?),
        "reword_head" => ok(status::reword_head(
            &repo()?,
            &arg::<String>(args, "message")?,
            c,
        )?),
        "get_changelists" => ok(state::load_changelists(data_dir, &repo()?)),
        "set_changelists" => {
            state::save_changelists(data_dir, &repo()?, &arg(args, "data")?);
            ok(())
        }
        // Actions (branches, commits, remotes, worktrees, stashes, conflicts)
        "run_action" => {
            let askpass = ops::ensure_askpass(data_dir).ok();
            ok(ops::run_action(
                &repo()?,
                &arg(args, "action")?,
                askpass.as_deref(),
                c,
            )?)
        }
        // Stashes
        "get_stashes" => ok(stash::list_stashes(&repo()?, c)?),
        "get_stash_files" => ok(stash::stash_files(
            &repo()?,
            &arg::<String>(args, "hash")?,
            c,
        )?),
        "get_stash_diff" => ok(stash::stash_file_diff(
            &repo()?,
            &arg::<String>(args, "hash")?,
            &arg(args, "change")?,
            c,
        )?),
        // Interactive rebase
        "rebase_plan" => ok(rebase::rebase_plan(
            &repo()?,
            &arg::<String>(args, "from")?,
            c,
        )?),
        "rebase_start" => ok(rebase::rebase_start(
            &repo()?,
            &arg::<String>(args, "from")?,
            &arg::<Vec<rebase::RebaseStep>>(args, "steps")?,
            &data_dir.join("rebase"),
            c,
        )?),
        _ => Err(format!("unknown command: {cmd}")),
    }
}

#[tauri::command]
pub async fn call(
    app: tauri::AppHandle,
    tabs: tauri::State<'_, crate::state::Tabs>,
    term: tauri::State<'_, crate::term::TermState>,
    cmd: String,
    args: Option<Value>,
) -> Result<Value, String> {
    use tauri::Manager;
    let args = args.unwrap_or_else(|| json!({}));
    let tab = args["tab"].as_str().unwrap_or_default();
    let st = tabs.get(tab);
    if let Some(r) = crate::term::handle(&app, &term, tab, &st.repo_path(), &cmd, &args) {
        return r;
    }
    if cmd == "close_tab" {
        crate::term::close(&term, tab);
        tabs.remove(tab);
        return Ok(Value::Null);
    }
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("cacti"));
    dispatch(&st, &dir, &cmd, &args)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::test_support::TempRepo;

    #[test]
    fn dispatch_routes_and_rejects_unknown() {
        let repo = TempRepo::new();
        repo.commit("a", "1", "first");
        let st = AppState::default();
        let dir = tempfile::TempDir::new().unwrap();
        let info = dispatch(&st, dir.path(), "open_repo", &json!({"path": repo.path()})).unwrap();
        assert_eq!(info["head"]["branch"], "main");
        let log = dispatch(&st, dir.path(), "get_log", &json!({"skip": 0, "limit": 10})).unwrap();
        assert_eq!(log.as_array().unwrap().len(), 1);
        assert_eq!(
            dispatch(&st, dir.path(), "nope", &json!({})).unwrap_err(),
            "unknown command: nope"
        );
        assert!(
            dispatch(&st, dir.path(), "get_log", &json!({}))
                .unwrap_err()
                .starts_with("bad argument `skip`")
        );
    }
}
