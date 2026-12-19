use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{Emitter, Manager};
use tauri_plugin_fs::FsExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

#[tauri::command]
async fn save_file_native(
    title: String,
    default_name: String,
    content: String,
    extension: String,
) -> Result<Option<String>, String> {
    let dialog = rfd::AsyncFileDialog::new()
        .set_title(&title)
        .set_file_name(&format!("{}.{}", default_name, extension))
        .add_filter("Document", &[&extension]);

    if let Some(file_handle) = dialog.save_file().await {
        let path = file_handle.path().to_path_buf();
        std::fs::write(&path, content).map_err(|e| e.to_string())?;
        Ok(Some(path.to_string_lossy().to_string()))
    } else {
        Ok(None)
    }
}

#[derive(serde::Serialize)]
struct SystemInfo {
    os: String,
    version: Option<String>,
}

/// Betriebssystem und -version fuer den lokalen Status-Dialog. WKWebView
/// friert die macOS-Version im User-Agent auf "10_15_7" ein, deshalb fragt
/// dieser Befehl das System selbst. Fehlt `sw_vers`, bleibt `version` leer.
#[tauri::command]
fn system_info() -> SystemInfo {
    let version = std::process::Command::new("sw_vers")
        .arg("-productVersion")
        .output()
        .ok()
        .filter(|output| output.status.success())
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    SystemInfo {
        os: std::env::consts::OS.to_string(),
        version,
    }
}

fn create_app_menu<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> tauri::Result<Menu<R>> {
    let app_menu = Submenu::with_items(
        app,
        "Tapy",
        true,
        &[
            &PredefinedMenuItem::about(app, Some("About Tapy"), None)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "menu-settings", "Settings...", true, Some("CmdOrCtrl+,"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::services(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::hide(app, Some("Hide Tapy"))?,
            &PredefinedMenuItem::hide_others(app, Some("Hide Others"))?,
            &PredefinedMenuItem::show_all(app, Some("Show All"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::quit(app, Some("Quit Tapy"))?,
        ],
    )?;

    let file_menu = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &MenuItem::with_id(app, "menu-new-sheet", "New Sheet", true, Some("CmdOrCtrl+N"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::close_window(app, Some("Close Window"))?,
        ],
    )?;

    let edit_menu = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            &PredefinedMenuItem::undo(app, None)?,
            &PredefinedMenuItem::redo(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;

    let view_menu = Submenu::with_items(
        app,
        "View",
        true,
        &[
            &MenuItem::with_id(app, "menu-toggle-sidebar", "Toggle Sidebar", true, Some("CmdOrCtrl+/"))?,
            &MenuItem::with_id(app, "menu-toggle-results", "Toggle Results", true, Some("CmdOrCtrl+B"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::fullscreen(app, None)?,
        ],
    )?;

    let window_menu = Submenu::with_items(
        app,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::bring_all_to_front(app, None)?,
        ],
    )?;

    Menu::with_items(app, &[&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu])
}

/// Externe Ziele aus dem Anwendungsmenue. WKWebView bricht eine
/// `mailto:`- oder `https:`-Navigation ohne Handler ab, deshalb oeffnet die App
/// sie ueber das System. Erlaubt sind nur `mailto:` und `gettapy.com` —
/// alles andere wird abgelehnt, statt es an `open` zu reichen.
fn is_allowed_external_url(url: &str) -> bool {
    if url.trim() != url || url.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return false;
    }
    if let Some(address) = url.strip_prefix("mailto:") {
        return !address.is_empty();
    }
    if let Some(rest) = url.strip_prefix("https://") {
        let host = rest
            .split(['/', '?', '#', ':'])
            .next()
            .unwrap_or_default();
        return host == "gettapy.com" || host.ends_with(".gettapy.com");
    }
    false
}

#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    if !is_allowed_external_url(&url) {
        return Err(format!("external url not allowed: {url}"));
    }
    std::process::Command::new("open")
        .arg(&url)
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

/// Allows the user-selected notebook folder (and its recursive contents) in
/// the fs plugin's runtime scope. The folder is chosen through the native
/// dialog or restored from the persisted path; no static filesystem path scope
/// is granted, so every notebook folder needs this runtime allowance.
#[tauri::command]
fn allow_notebook_folder(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let candidate = std::path::Path::new(&path);
    if !candidate.is_absolute() {
        return Err("notebook folder path must be absolute".to_string());
    }
    app.fs_scope()
        .allow_directory(candidate, true)
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![save_file_native, system_info, open_external, allow_notebook_folder])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            if let Ok(menu) = create_app_menu(app.handle()) {
                let _ = app.set_menu(menu);
            }

            app.on_menu_event(|app_handle, event| {
                let id_str = event.id().as_ref();
                match id_str {
                    "menu-settings" => {
                        let _ = app_handle.emit("menu-open-settings", ());
                    }
                    "menu-new-sheet" => {
                        let _ = app_handle.emit("menu-new-sheet", ());
                    }
                    "menu-toggle-sidebar" => {
                        let _ = app_handle.emit("menu-toggle-sidebar", ());
                    }
                    "menu-toggle-results" => {
                        let _ = app_handle.emit("menu-toggle-results", ());
                    }
                    _ => {}
                }
            });

            let shortcut = "Option+Space".parse::<Shortcut>();
            if let Ok(s) = shortcut {
                let app_handle = app.handle().clone();
                let _ = app.handle().plugin(
                    tauri_plugin_global_shortcut::Builder::new()
                        .with_handler(move |_app, sc, event| {
                            if sc == &s && event.state() == ShortcutState::Pressed {
                                if let Some(window) = app_handle.get_webview_window("main") {
                                    let is_visible = window.is_visible().unwrap_or(false);
                                    let is_focused = window.is_focused().unwrap_or(false);
                                    if is_visible && is_focused {
                                        let _ = window.hide();
                                    } else {
                                        let _ = window.show();
                                        let _ = window.unminimize();
                                        let _ = window.set_focus();
                                        let _ = window.emit("desktop-spotlight-activated", ());
                                    }
                                }
                            }
                        })
                        .build(),
                );
                let _ = app.global_shortcut().register(s);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
