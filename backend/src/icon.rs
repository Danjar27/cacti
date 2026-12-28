//! A project's own icon, shown in the rail in place of its initials.
use base64::{Engine, engine::general_purpose::STANDARD};
use std::path::Path;

const NAMES: [&str; 6] = [
    "favicon.svg",
    "favicon.png",
    "favicon.ico",
    "apple-touch-icon.png",
    "icon.svg",
    "icon.png",
];
const DIRS: [&str; 9] = [
    "",
    "public",
    "static",
    "app",
    "src/app",
    "frontend/public",
    "web/public",
    "src-tauri/icons",
    "backend/icons",
];
const MAX_BYTES: u64 = 256 * 1024;

/// The first icon found in the usual places, as a data URL. Monorepos are searched one level into `apps/`.
pub fn project_icon(root: &Path) -> Option<String> {
    let root = root.canonicalize().ok()?;
    let mut bases = vec![root.clone()];
    if let Ok(apps) = root.join("apps").read_dir() {
        let mut apps: Vec<_> = apps.flatten().map(|e| e.path()).collect();
        apps.sort();
        bases.extend(apps);
    }
    bases
        .iter()
        .flat_map(|base| DIRS.iter().map(move |dir| base.join(dir)))
        .flat_map(|dir| NAMES.iter().map(move |name| dir.join(name)))
        .find_map(|path| {
            // A link pointing out of the project is not the project's icon.
            let path = path.canonicalize().ok()?;
            let meta = path.metadata().ok()?;
            if !path.starts_with(&root) || !meta.is_file() || meta.len() > MAX_BYTES {
                return None;
            }
            let mime = match path.extension()?.to_str()? {
                "svg" => "image/svg+xml",
                "png" => "image/png",
                "ico" => "image/x-icon",
                _ => return None,
            };
            let data = STANDARD.encode(std::fs::read(&path).ok()?);
            Some(format!("data:{mime};base64,{data}"))
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_a_favicon_and_skips_what_is_too_big() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(project_icon(dir.path()), None);
        let public = dir.path().join("apps/site/public");
        std::fs::create_dir_all(&public).unwrap();
        std::fs::write(dir.path().join("icon.png"), vec![0; 300 * 1024]).unwrap();
        std::fs::write(public.join("favicon.svg"), "<svg/>").unwrap();
        assert_eq!(
            project_icon(dir.path()).unwrap(),
            "data:image/svg+xml;base64,PHN2Zy8+"
        );
    }
}
