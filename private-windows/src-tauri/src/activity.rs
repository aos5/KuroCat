//! Subscribe to keyboard activity notifications. Never unpack the input packet.
use std::io;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::UI::Input::{
    RegisterRawInputDevices, RAWINPUTDEVICE, RIDEV_INPUTSINK, RIDEV_REMOVE,
};
use windows_sys::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
use windows_sys::Win32::UI::WindowsAndMessaging::{WM_INPUT, WM_NCDESTROY};

struct KeyboardActivity {
    app: AppHandle,
    last_pulse: Option<Instant>,
}

const SUBCLASS_ID: usize = 0x4b50;

pub fn listen(hwnd: HWND, enabled: bool) -> io::Result<()> {
    let keyboard = RAWINPUTDEVICE {
        usUsagePage: 1,
        usUsage: 6,
        dwFlags: if enabled {
            RIDEV_INPUTSINK
        } else {
            RIDEV_REMOVE
        },
        hwndTarget: if enabled { hwnd } else { std::ptr::null_mut() },
    };
    if unsafe { RegisterRawInputDevices(&keyboard, 1, size_of::<RAWINPUTDEVICE>() as u32) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

pub fn attach(hwnd: HWND, app: AppHandle) -> io::Result<()> {
    let state = Box::into_raw(Box::new(KeyboardActivity {
        app,
        last_pulse: None,
    }));
    if unsafe { SetWindowSubclass(hwnd, Some(handle_message), SUBCLASS_ID, state as usize) } == 0 {
        unsafe { drop(Box::from_raw(state)) };
        return Err(io::Error::last_os_error());
    }
    listen(hwnd, true)
}

unsafe extern "system" fn handle_message(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    id: usize,
    data: usize,
) -> LRESULT {
    if msg == WM_INPUT {
        let state = &mut *(data as *mut KeyboardActivity);
        let now = Instant::now();
        if state
            .last_pulse
            .is_none_or(|last| now.duration_since(last) >= Duration::from_millis(90))
        {
            state.last_pulse = Some(now);
            let _ = state.app.emit_to("main", "typing-pulse", ());
        }
    } else if msg == WM_NCDESTROY {
        RemoveWindowSubclass(hwnd, Some(handle_message), id);
        drop(Box::from_raw(data as *mut KeyboardActivity));
    }
    // Windows requires default processing for foreground Raw Input cleanup.
    DefSubclassProc(hwnd, msg, wparam, lparam)
}
