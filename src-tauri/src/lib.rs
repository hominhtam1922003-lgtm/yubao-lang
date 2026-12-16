use std::sync::Mutex;
use tauri::{Emitter, Manager};
use tauri_plugin_deep_link::DeepLinkExt;

struct PendingDeepLinkState(Mutex<Option<String>>);

fn store_and_emit_deep_link(app: &tauri::AppHandle, url_str: String) {
    if url_str.len() > 4096 {
        return;
    }
    let lower = url_str.to_lowercase();
    if !(lower.starts_with("yubao://auth/") || lower.starts_with("yubao://dictionary")) {
        return;
    }
    if let Some(state) = app.try_state::<PendingDeepLinkState>() {
        if let Ok(mut guard) = state.0.lock() {
            *guard = Some(url_str.clone());
        }
    }
    let _ = app.emit("yubao://deep-link", url_str);
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn get_pending_deep_link(state: tauri::State<'_, PendingDeepLinkState>) -> Option<String> {
    state.0.lock().ok().and_then(|mut g| g.take())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(PendingDeepLinkState(Mutex::new(None)))
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            for arg in argv {
                if arg.to_lowercase().starts_with("yubao://") {
                    store_and_emit_deep_link(app, arg);
                }
            }
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            // Bật chống chụp/quay màn hình ở tầng Win32 (SetWindowDisplayAffinity via Tauri set_content_protected).
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_content_protected(true);
            }
            let handle = app.handle().clone();
            let _ = app.deep_link().register_all();
            app.deep_link().on_open_url(move |event| {
                if let Some(first) = event.urls().first() {
                    store_and_emit_deep_link(&handle, first.to_string());
                }
            });
            for arg in std::env::args().skip(1) {
                if arg.to_lowercase().starts_with("yubao://") {
                    store_and_emit_deep_link(app.handle(), arg);
                    break;
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_pending_deep_link])
        .run(tauri::generate_context!())
        .expect("Lỗi khởi chạy Yubao Lang Desktop");
}
