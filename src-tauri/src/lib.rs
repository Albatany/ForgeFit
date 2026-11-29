// The desktop app is the same web build in a native window. No extra native commands are exposed.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("ForgeFit could not start");
}
