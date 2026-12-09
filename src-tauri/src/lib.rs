//! `duo-app` バックエンドのコアライブラリ.
//!
//! Tauri アプリケーションの初期化, IPC ハンドラー (`commands` モジュール) の設定,
//! ログ出力 (`logging` モジュール) の初期化, およびイベントループの実行を管理します.

/// フロントエンドと通信する IPC コマンドを提供するモジュール.
pub mod commands;
/// DUO 3.0 の例文と音声のファイルを読むモジュール.
pub mod duo;
/// 標準エラー出力とログファイルへのログ出力を設定するモジュール.
pub mod logging;

/// フロントエンドと通信する IPC コマンドの Specta ビルダーを構築します.
///
/// # Returns
///
/// 登録済みの全 IPC コマンドを含む [`tauri_specta::Builder`].
pub fn specta_builder() -> tauri_specta::Builder<tauri::Wry> {
    tauri_specta::Builder::<tauri::Wry>::new()
        // 失敗したコマンドは, エラー (文字列) で Promise を reject する
        .error_handling(tauri_specta::ErrorHandlingMode::Throw)
        .commands(tauri_specta::collect_commands![
            commands::data::list_sentences,
            commands::data::list_tracks,
            commands::data::list_english,
            commands::data::list_words,
            commands::progress::load_progress,
            commands::progress::save_progress,
            commands::frontend_log::log_frontend_message,
        ])
}

/// Tauri アプリケーションをビルドして実行します.
///
/// # Panics
///
/// Tauri アプリケーションの初期化で修復不能なエラーが発生した場合,
/// `"error while building tauri application"` メッセージとともにパニックします.
#[cfg(not(tarpaulin_include))]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    logging::init_logging();
    let specta = specta_builder();
    tauri::Builder::default()
        .invoke_handler(specta.invoke_handler())
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}

#[cfg(test)]
#[path = "../tests/unit/test_lib.rs"]
mod tests;
