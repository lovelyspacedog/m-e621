// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

const IMAGE_EXTS: &[&str] = &["jpg", "jpeg", "png", "gif", "webp"];
const VIDEO_EXTS: &[&str] = &["webm", "mp4", "mkv", "mov"];
const AUDIO_EXTS: &[&str] = &["flac", "mp3", "m4a", "ogg", "opus", "wav"];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalFileEntry {
  relative_path: String,
  name: String,
  ext: String,
  size: u64,
  last_modified: u64,
  kind: String,
  /// False when an .mp4 lacks ftyp / looks like MPEG-TS (mislabeled).
  playable: bool,
}

fn ext_of(name: &str) -> String {
  Path::new(name)
    .extension()
    .and_then(|e| e.to_str())
    .map(|e| e.to_ascii_lowercase())
    .unwrap_or_default()
}

fn kind_for_ext(ext: &str) -> Option<&'static str> {
  if IMAGE_EXTS.contains(&ext) {
    Some("image")
  } else if VIDEO_EXTS.contains(&ext) {
    Some("video")
  } else if AUDIO_EXTS.contains(&ext) {
    Some("audio")
  } else {
    None
  }
}

fn mtime_ms(meta: &fs::Metadata) -> u64 {
  meta
    .modified()
    .ok()
    .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
    .map(|d| d.as_millis() as u64)
    .unwrap_or(0)
}

/// Match browser Local sniff: reject MPEG-TS-as-mp4; require ftyp box.
fn sniff_mp4_playable(path: &Path) -> bool {
  let mut file = match fs::File::open(path) {
    Ok(f) => f,
    Err(_) => return false,
  };
  let mut buf = [0u8; 12];
  use std::io::Read;
  let n = match file.read(&mut buf) {
    Ok(n) => n,
    Err(_) => return false,
  };
  if n == 0 {
    return false;
  }
  if buf[0] == 0x47 {
    return false;
  }
  if n >= 8 && buf[4] == b'f' && buf[5] == b't' && buf[6] == b'y' && buf[7] == b'p' {
    return true;
  }
  false
}

fn playable_for(ext: &str, path: &Path) -> bool {
  if ext == "mp4" {
    return sniff_mp4_playable(path);
  }
  // Images, audio, webm, and other listed video containers are treated as playable.
  true
}

fn walk_media(root: &Path, dir: &Path, prefix: &str, out: &mut Vec<LocalFileEntry>) -> Result<(), String> {
  let entries = fs::read_dir(dir).map_err(|e| e.to_string())?;
  for entry in entries {
    let entry = entry.map_err(|e| e.to_string())?;
    let path = entry.path();
    let name = entry.file_name().to_string_lossy().to_string();
    if name.starts_with('.') {
      continue;
    }
    let meta = entry.metadata().map_err(|e| e.to_string())?;
    if meta.is_dir() {
      let next_prefix = if prefix.is_empty() {
        name.clone()
      } else {
        format!("{}/{}", prefix, name)
      };
      walk_media(root, &path, &next_prefix, out)?;
      continue;
    }
    if !meta.is_file() {
      continue;
    }
    let ext = ext_of(&name);
    let Some(kind) = kind_for_ext(&ext) else {
      continue;
    };
    let relative_path = if prefix.is_empty() {
      name.clone()
    } else {
      format!("{}/{}", prefix, name)
    };
    out.push(LocalFileEntry {
      relative_path,
      name,
      ext: ext.clone(),
      size: meta.len(),
      last_modified: mtime_ms(&meta),
      kind: kind.to_string(),
      playable: playable_for(&ext, &path),
    });
  }
  Ok(())
}

fn resolve_under_root(root: &str, relative_or_abs: &str) -> Result<PathBuf, String> {
  let root_path = PathBuf::from(root)
    .canonicalize()
    .map_err(|e| format!("Invalid root folder: {}", e))?;
  let candidate = {
    let p = PathBuf::from(relative_or_abs);
    if p.is_absolute() {
      p
    } else {
      root_path.join(p)
    }
  };
  let canonical = candidate
    .canonicalize()
    .map_err(|e| format!("Invalid path: {}", e))?;
  if !canonical.starts_with(&root_path) {
    return Err("Path escapes Local browse root".into());
  }
  Ok(canonical)
}

/// Resolve a path that may not exist yet (for writes). Canonicalize parents only.
fn resolve_for_write(root: &str, relative_path: &str) -> Result<PathBuf, String> {
  let root_path = PathBuf::from(root)
    .canonicalize()
    .map_err(|e| format!("Invalid root folder: {}", e))?;
  let rel = relative_path.replace('\\', "/");
  if rel.is_empty() || rel.contains("..") {
    return Err("Invalid relative path".into());
  }
  let candidate = root_path.join(&rel);
  let parent = candidate
    .parent()
    .ok_or_else(|| "Invalid relative path".to_string())?;
  if parent.exists() {
    let parent_canon = parent
      .canonicalize()
      .map_err(|e| format!("Invalid parent path: {}", e))?;
    if !parent_canon.starts_with(&root_path) {
      return Err("Path escapes Local browse root".into());
    }
    let name = candidate
      .file_name()
      .ok_or_else(|| "Invalid relative path".to_string())?;
    Ok(parent_canon.join(name))
  } else {
    // Ensure every ancestor we create stays under root via component walk.
    let mut cur = root_path.clone();
    let parts: Vec<&str> = rel.split('/').filter(|p| !p.is_empty()).collect();
    if parts.is_empty() {
      return Err("Invalid relative path".into());
    }
    for part in &parts[..parts.len() - 1] {
      if *part == "." || *part == ".." {
        return Err("Invalid relative path".into());
      }
      cur = cur.join(part);
    }
    let name = parts[parts.len() - 1];
    if name == "." || name == ".." {
      return Err("Invalid relative path".into());
    }
    Ok(cur.join(name))
  }
}

#[tauri::command]
fn pick_local_folder() -> Result<Option<String>, String> {
  let folder = tauri::api::dialog::blocking::FileDialogBuilder::new()
    .set_title("Choose Local browse folder")
    .pick_folder();
  Ok(folder.map(|p| p.to_string_lossy().to_string()))
}

#[tauri::command]
fn list_local_media(root: String) -> Result<Vec<LocalFileEntry>, String> {
  let root_path = PathBuf::from(&root)
    .canonicalize()
    .map_err(|e| format!("Invalid root folder: {}", e))?;
  if !root_path.is_dir() {
    return Err("Local browse root is not a directory".into());
  }
  let mut out = Vec::new();
  walk_media(&root_path, &root_path, "", &mut out)?;
  out.sort_by(|a, b| b.last_modified.cmp(&a.last_modified));
  Ok(out)
}

#[tauri::command]
fn read_local_file(root: String, relative_path: String) -> Result<Vec<u8>, String> {
  let path = resolve_under_root(&root, &relative_path)?;
  fs::read(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_local_file(root: String, relative_path: String, bytes: Vec<u8>) -> Result<(), String> {
  let path = resolve_for_write(&root, &relative_path)?;
  if let Some(parent) = path.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  // Re-check after create_dir_all: final path must stay under root.
  let root_path = PathBuf::from(&root)
    .canonicalize()
    .map_err(|e| format!("Invalid root folder: {}", e))?;
  let parent_canon = path
    .parent()
    .ok_or_else(|| "Invalid relative path".to_string())?
    .canonicalize()
    .map_err(|e| format!("Invalid parent path: {}", e))?;
  if !parent_canon.starts_with(&root_path) {
    return Err("Path escapes Local browse root".into());
  }
  // Do not follow symlinks: fs::write would overwrite an off-root target.
  if path.exists() {
    let meta = fs::symlink_metadata(&path).map_err(|e| e.to_string())?;
    if meta.file_type().is_symlink() {
      return Err("Refusing to write through a symlink".into());
    }
    let canon = path
      .canonicalize()
      .map_err(|e| format!("Invalid path: {}", e))?;
    if !canon.starts_with(&root_path) {
      return Err("Path escapes Local browse root".into());
    }
  }
  fs::write(&path, bytes).map_err(|e| e.to_string())
}

#[tauri::command]
fn remove_local_file(root: String, relative_path: String) -> Result<(), String> {
  let path = resolve_under_root(&root, &relative_path)?;
  if path.is_dir() {
    return Err("Refusing to remove a directory".into());
  }
  fs::remove_file(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn read_local_text(root: String, relative_path: String) -> Result<String, String> {
  let path = resolve_under_root(&root, &relative_path)?;
  fs::read_to_string(path).map_err(|e| e.to_string())
}

mod desktop_login;

use tauri::{
  CustomMenuItem, Manager, SystemTray, SystemTrayEvent, SystemTrayMenu, SystemTrayMenuItem,
};

const TRAY_ID_SHOW: &str = "tray_show";
const TRAY_ID_CHECK: &str = "tray_check";
const TRAY_ID_QUIT: &str = "tray_quit";

fn focus_main_window(app: &tauri::AppHandle) {
  if let Some(window) = app.get_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
  }
}

fn main() {
  let show = CustomMenuItem::new(TRAY_ID_SHOW.to_string(), "Show PawDeck");
  let check = CustomMenuItem::new(TRAY_ID_CHECK.to_string(), "Check for updates");
  let quit = CustomMenuItem::new(TRAY_ID_QUIT.to_string(), "Quit");
  let tray_menu = SystemTrayMenu::new()
    .add_item(show)
    .add_item(check)
    .add_native_item(SystemTrayMenuItem::Separator)
    .add_item(quit);
  let tray = SystemTray::new().with_menu(tray_menu);

  tauri::Builder::default()
    .system_tray(tray)
    .on_system_tray_event(|app, event| match event {
      SystemTrayEvent::MenuItemClick { id, .. } => {
        if id == TRAY_ID_SHOW {
          focus_main_window(app);
        } else if id == TRAY_ID_CHECK {
          focus_main_window(app);
          if let Some(window) = app.get_window("main") {
            let _ = window.emit("tray-wake-check", ());
          }
        } else if id == TRAY_ID_QUIT {
          app.exit(0);
        }
      }
      SystemTrayEvent::LeftClick { .. } => {
        focus_main_window(app);
      }
      _ => {}
    })
    .invoke_handler(tauri::generate_handler![
      pick_local_folder,
      list_local_media,
      read_local_file,
      write_local_file,
      remove_local_file,
      read_local_text,
      desktop_login::sign_in_site
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
