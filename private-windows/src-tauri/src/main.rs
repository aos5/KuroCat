#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod activity;

use tauri::menu::{CheckMenuItem, Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager, State, WebviewWindow, Wry};

#[tauri::command]
fn show_menu(window: WebviewWindow, menu: State<'_, Menu<Wry>>) -> tauri::Result<()> {
    window.popup_menu(menu.inner())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![show_menu])
        .setup(|app| {
            let window = app
                .get_webview_window("main")
                .expect("configured main window");
            activity::attach(window.hwnd()?.0 as _, app.handle().clone())?;
            let pause =
                CheckMenuItem::with_id(app, "pause", "暂停打字感应", true, false, None::<&str>)?;
            let flat = CheckMenuItem::with_id(app, "flat", "使用 2D", true, false, None::<&str>)?;
            let skin = MenuItem::with_id(app, "skin", "下一只猫", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "退出桌宠", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&pause, &flat, &skin, &quit])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().expect("bundled icon").clone())
                .tooltip("KuroCat Private · 右键菜单")
                .menu(&menu)
                .build(app)?;
            app.manage(menu);
            app.on_menu_event(move |handle, ev| match ev.id().as_ref() {
                "pause" => {
                    if let (Ok(hwnd), Ok(paused)) = (window.hwnd(), pause.is_checked()) {
                        if activity::listen(hwnd.0 as _, !paused).is_err() {
                            let _ = pause.set_checked(!paused);
                            let _ = handle.emit_to("main", "input-error", ());
                        }
                    }
                }
                "flat" => {
                    if let Ok(enabled) = flat.is_checked() {
                        let _ = handle.emit_to("main", "flat-mode", enabled);
                    }
                }
                "skin" => {
                    let _ = handle.emit_to("main", "next-skin", ());
                }
                "quit" => handle.exit(0),
                _ => {}
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("KuroCat Private could not start");
}
