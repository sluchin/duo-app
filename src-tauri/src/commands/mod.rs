//! フロントエンドから呼び出す IPC コマンドを提供するモジュール.
//!
//! 例文と音声の一覧 (`data`), 暗記テストの記録 (`progress`), フロントエンドのログの転送 (`frontend_log`) の
//! サブモジュールへ分けています. 各コマンドは, 呼び出しやすいようにこのモジュールから再エクスポートします.

/// 例文と音声の一覧を返すコマンド.
pub mod data;
/// フロントエンドから転送されたログメッセージを記録するコマンド.
pub mod frontend_log;
/// 暗記テストの記録の保存と読み込みを行うコマンド.
pub mod progress;

#[cfg(not(tarpaulin_include))]
pub use data::{list_sentences, list_tracks};
pub use frontend_log::{log_frontend_message, FrontendLogEntry, LogLevel};
#[cfg(not(tarpaulin_include))]
pub use progress::{load_progress, save_progress};
