//! Embedded terminals, one per UI tab: the user's login shell on a pty, streamed to the UI as events.
use portable_pty::{Child, CommandBuilder, MasterPty, PtySize, native_pty_system};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{AppHandle, Emitter, Manager};

struct Session {
    id: u64,
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn Child + Send + Sync>,
}

/// At most one session per tab: opening a terminal replaces that tab's previous one.
#[derive(Default)]
pub struct TermState {
    sessions: Mutex<HashMap<String, Session>>,
    /// Bumped per session so a replaced session's reader goes quiet.
    generation: AtomicU64,
}

fn size(args: &Value) -> PtySize {
    let n = |k: &str, d: u16| {
        args.get(k)
            .and_then(Value::as_u64)
            .and_then(|v| u16::try_from(v).ok())
            .unwrap_or(d)
    };
    PtySize {
        rows: n("rows", 24),
        cols: n("cols", 80),
        pixel_width: 0,
        pixel_height: 0,
    }
}

pub fn close(st: &TermState, tab: &str) {
    if let Some(mut s) = st.sessions.lock().unwrap().remove(tab) {
        let _ = s.child.kill();
    }
}

/// Forwards pty output as UTF-8, holding back a character cut in half by a read boundary.
fn pump(app: &AppHandle, st: &TermState, tab: &str, gen_id: u64, mut reader: Box<dyn Read + Send>) {
    let live = || {
        st.sessions
            .lock()
            .unwrap()
            .get(tab)
            .is_some_and(|s| s.id == gen_id)
    };
    let mut buf = [0u8; 8192];
    let mut pending: Vec<u8> = Vec::new();
    while let Ok(n) = reader.read(&mut buf) {
        if n == 0 {
            break;
        }
        pending.extend_from_slice(&buf[..n]);
        let text = match std::str::from_utf8(&pending) {
            Ok(s) => {
                let s = s.to_string();
                pending.clear();
                s
            }
            Err(e) if e.error_len().is_none() => {
                let up = e.valid_up_to();
                let s = String::from_utf8_lossy(&pending[..up]).into_owned();
                pending.drain(..up);
                s
            }
            Err(_) => {
                let s = String::from_utf8_lossy(&pending).into_owned();
                pending.clear();
                s
            }
        };
        if !text.is_empty() && live() {
            let _ = app.emit("term-data", json!({ "tab": tab, "data": text }));
        }
    }
    if live() {
        let _ = app.emit("term-exit", json!({ "tab": tab }));
    }
}

fn open(
    app: &AppHandle,
    st: &TermState,
    tab: &str,
    cwd: &str,
    args: &Value,
) -> Result<Value, String> {
    close(st, tab);
    let pair = native_pty_system()
        .openpty(size(args))
        .map_err(|e| e.to_string())?;
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let mut cmd = CommandBuilder::new(shell);
    cmd.arg("-l");
    cmd.cwd(cwd);
    cmd.env("TERM", "xterm-256color");
    let child = pair.slave.spawn_command(cmd).map_err(|e| e.to_string())?;
    let reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
    let writer = pair.master.take_writer().map_err(|e| e.to_string())?;
    let id = st.generation.fetch_add(1, Ordering::SeqCst) + 1;
    let handle = app.clone();
    let name = tab.to_string();
    std::thread::spawn(move || pump(&handle, &handle.state::<TermState>(), &name, id, reader));
    st.sessions.lock().unwrap().insert(
        tab.to_string(),
        Session {
            id,
            master: pair.master,
            writer,
            child,
        },
    );
    Ok(Value::Null)
}

/// Handles the `term_*` commands; `None` for any other command.
pub fn handle(
    app: &AppHandle,
    st: &TermState,
    tab: &str,
    repo: &Result<std::path::PathBuf, String>,
    cmd: &str,
    args: &Value,
) -> Option<Result<Value, String>> {
    Some(match cmd {
        "term_open" => repo
            .clone()
            .and_then(|root| open(app, st, tab, &root.to_string_lossy(), args)),
        "term_write" => {
            let data = args.get("data").and_then(Value::as_str).unwrap_or("");
            if let Some(s) = st.sessions.lock().unwrap().get_mut(tab) {
                let _ = s.writer.write_all(data.as_bytes());
            }
            Ok(json!(null))
        }
        "term_resize" => {
            if let Some(s) = st.sessions.lock().unwrap().get(tab) {
                let _ = s.master.resize(size(args));
            }
            Ok(json!(null))
        }
        "term_close" => {
            close(st, tab);
            Ok(json!(null))
        }
        _ => return None,
    })
}
