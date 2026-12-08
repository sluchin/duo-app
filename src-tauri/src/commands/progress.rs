//! 暗記テストの記録の保存と読み込みを行うコマンド.

use crate::duo::{load_progress_from, save_progress_to, Progress};
use tauri::{AppHandle, Manager};

/// 暗記テストの記録を返します.
///
/// # Arguments
///
/// * `app` - アプリのハンドル.
///
/// # Returns
///
/// 記録. 無いときは, 空の記録.
#[cfg(not(tarpaulin_include))]
#[tauri::command(async)]
#[specta::specta]
pub fn load_progress(app: AppHandle) -> Result<Progress, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(load_progress_from(&dir))
}

/// 暗記テストの記録を保存します.
///
/// # Arguments
///
/// * `app` - アプリのハンドル.
/// * `progress` - 保存する記録.
///
/// # Returns
///
/// 書けなければ, [`Err`] (表示用の理由).
#[cfg(not(tarpaulin_include))]
#[tauri::command(async)]
#[specta::specta]
pub fn save_progress(app: AppHandle, progress: Progress) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    save_progress_to(&dir, &progress)
}
