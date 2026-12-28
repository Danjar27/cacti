pub mod cli;
pub mod commands;
pub mod git;
pub mod icon;
pub mod state;
pub mod term;

/// Appends entries from `extra` that are not already in `base`, keeping order.
pub fn merge_paths(base: &str, extra: &str) -> String {
    let mut out: Vec<&str> = base.split(':').filter(|p| !p.is_empty()).collect();
    for p in extra.split(':').filter(|p| !p.is_empty()) {
        if !out.contains(&p) {
            out.push(p);
        }
    }
    out.join(":")
}

/// Apps opened from Finder get a minimal PATH; borrow the login shell's so git hooks,
/// credential helpers and LFS resolve the same way as in a terminal.
fn inherit_shell_path() {
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let Ok(out) = std::process::Command::new(shell)
        .args(["-ilc", "printf %s \"$PATH\""])
        .output()
    else {
        return;
    };
    let current = std::env::var("PATH").unwrap_or_default();
    let merged = merge_paths(&current, String::from_utf8_lossy(&out.stdout).trim());
    // SAFETY: runs first thing in run(), before Tauri or any other thread starts.
    #[allow(unsafe_code)]
    unsafe {
        std::env::set_var("PATH", merged);
    };
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    inherit_shell_path();
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(state::Tabs::default())
        .manage(term::TermState::default())
        .invoke_handler(tauri::generate_handler![commands::call])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::merge_paths;

    #[test]
    fn merge_paths_appends_missing_shell_entries_in_order() {
        assert_eq!(
            merge_paths(
                "/usr/bin:/bin",
                "/opt/homebrew/bin:/usr/bin:/Users/me/.cargo/bin:"
            ),
            "/usr/bin:/bin:/opt/homebrew/bin:/Users/me/.cargo/bin"
        );
        assert_eq!(merge_paths("/usr/bin", ""), "/usr/bin");
    }
}
