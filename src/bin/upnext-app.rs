//! `upnext-app`: UpNext's app window as a program of its own. On Windows, a
//! console program opens a terminal when started from the Start menu, so
//! `upnext` is the console one and this is the desktop one. Elsewhere it's the
//! same as `upnext app`.

#![cfg_attr(windows, windows_subsystem = "windows")]

fn main() -> std::process::ExitCode {
    upnext::cli::app::desktop_main()
}
