//! The `cacti` terminal command: a link from /usr/local/bin to the script in the app bundle.
use std::path::{Path, PathBuf};

const LINK: &str = "/usr/local/bin/cacti";

/// `Contents/Resources/cacti`; None outside a macOS app bundle (dev runs, dev bridge).
fn bundled_script() -> Option<PathBuf> {
    let script = std::env::current_exe()
        .ok()?
        .parent()?
        .parent()?
        .join("Resources/cacti");
    (cfg!(target_os = "macos") && script.is_file()).then_some(script)
}

/// `path` is a PATH value. A dangling link (app moved or deleted) does not count.
fn on_path(path: &str) -> bool {
    std::env::split_paths(path).any(|dir| dir.join("cacti").is_file())
}

/// True when the UI should offer to install the command.
pub fn missing() -> bool {
    bundled_script().is_some() && !on_path(&std::env::var("PATH").unwrap_or_default())
}

#[cfg(unix)]
fn link(script: &Path, dest: &Path) -> std::io::Result<()> {
    if dest.is_symlink() {
        std::fs::remove_file(dest)?;
    }
    std::os::unix::fs::symlink(script, dest)
}

#[cfg(unix)]
pub fn install() -> Result<(), String> {
    let script =
        bundled_script().ok_or("The cacti command is only available from the installed app")?;
    if link(&script, Path::new(LINK)).is_ok() {
        return Ok(());
    }
    // /usr/local/bin is usually root-owned: ask macOS for an administrator password.
    // The script path goes in as an argument, never as AppleScript source.
    let out = std::process::Command::new("/usr/bin/osascript")
        .args([
            "-e", "on run argv",
            "-e", &format!("do shell script \"mkdir -p /usr/local/bin && ln -sfn \" & quoted form of item 1 of argv & \" {LINK}\" with administrator privileges"),
            "-e", "end run",
        ])
        .arg(&script)
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(())
    } else {
        Err(format!(
            "Could not add cacti to PATH: {}",
            String::from_utf8_lossy(&out.stderr).trim()
        ))
    }
}

#[cfg(not(unix))]
pub fn install() -> Result<(), String> {
    Err("The cacti command is only supported on macOS".into())
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;

    #[test]
    fn linked_command_is_found_until_its_script_disappears() {
        let tmp = tempfile::TempDir::new().unwrap();
        let (script, bin) = (tmp.path().join("script"), tmp.path().join("bin"));
        std::fs::write(&script, "#!/bin/sh\n").unwrap();
        std::fs::create_dir(&bin).unwrap();
        let path = format!("/nonexistent:{}", bin.display());
        assert!(!on_path(&path));
        link(&script, &bin.join("cacti")).unwrap();
        assert!(on_path(&path));
        std::fs::remove_file(&script).unwrap();
        assert!(!on_path(&path));
        // Reinstalling over the dangling link works.
        std::fs::write(&script, "#!/bin/sh\n").unwrap();
        link(&script, &bin.join("cacti")).unwrap();
        assert!(on_path(&path));
    }

    /// tauri-build copies `bundle.resources` into target/debug, where a resource named
    /// `cacti` overwrites the app binary and macOS then refuses to open file panels.
    #[test]
    fn terminal_script_is_only_added_at_bundle_time() {
        let conf: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert!(conf["bundle"]["resources"].is_null());
        assert_eq!(
            conf["bundle"]["macOS"]["files"]["Resources/cacti"],
            "../bin/cacti"
        );
    }
}
