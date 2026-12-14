//! Dev-only: serves `commands::dispatch` over HTTP on 127.0.0.1:7777 so the UI can run
//! in a plain browser (`bun run dev`, which also starts this) against real git. Not part of the app bundle.
//! Run alone: `bun run bridge -- [repo-path]`
use cacti_lib::{commands::dispatch, state::Tabs};
use serde_json::{Value, json};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpListener;

const ALLOWED_ORIGIN: &str = "http://localhost:1420";

fn main() {
    let tabs = Tabs::default();
    let dir = std::env::temp_dir().join("cacti-dev-bridge");
    let listener = TcpListener::bind("127.0.0.1:7777").expect("bind 7777");
    eprintln!("dev bridge on http://127.0.0.1:7777");
    for stream in listener.incoming().flatten() {
        let mut reader = BufReader::new(stream.try_clone().unwrap());
        let mut line = String::new();
        if reader.read_line(&mut line).is_err() {
            continue;
        }
        let mut len = 0usize;
        let mut origin = String::new();
        loop {
            let mut h = String::new();
            if reader.read_line(&mut h).unwrap_or(0) == 0 || h == "\r\n" {
                break;
            }
            let lower = h.to_ascii_lowercase();
            if let Some(v) = lower.strip_prefix("content-length:") {
                len = v.trim().parse().unwrap_or(0);
            } else if let Some(v) = lower.strip_prefix("origin:") {
                origin = v.trim().to_string();
            }
        }
        let mut body = vec![0; len];
        let _ = reader.read_exact(&mut body);
        // Only the Vite dev page may drive git; any other website could otherwise run commands.
        let (status, payload) = if origin != ALLOWED_ORIGIN {
            ("403 Forbidden", String::new())
        } else if line.starts_with("OPTIONS") {
            ("204 No Content", String::new())
        } else {
            let req: Value = serde_json::from_slice(&body).unwrap_or(json!({}));
            let cmd = req["cmd"].as_str().unwrap_or("");
            let args = req.get("args").cloned().unwrap_or(json!({}));
            let tab = args["tab"].as_str().unwrap_or_default();
            let result = if cmd == "close_tab" {
                tabs.remove(tab);
                Ok(Value::Null)
            } else {
                dispatch(&tabs.get(tab), &dir, cmd, &args)
            };
            match result {
                Ok(v) => ("200 OK", json!({ "ok": v }).to_string()),
                Err(e) => ("200 OK", json!({ "err": e }).to_string()),
            }
        };
        let mut s = stream;
        let _ = write!(
            s,
            "HTTP/1.1 {status}\r\nAccess-Control-Allow-Origin: {ALLOWED_ORIGIN}\r\nAccess-Control-Allow-Headers: content-type\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{payload}",
            payload.len()
        );
    }
}
