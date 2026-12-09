//! ビルドスクリプト. Tauri のビルド (設定・権限・アイコンなど) を行います.

/// フロントエンドから呼べる, アプリ独自の IPC コマンド (`lib.rs` の `specta_builder` と同じもの).
///
/// ここに書いたコマンドには, 権限 `allow-<コマンド名 (`_` を `-` にしたもの)>` が作られます.
/// 呼べるのは, `capabilities/default.json` で許可したコマンドだけです (書き忘れると, 実行時に拒否される).
/// `test_lib.rs` の `test_capabilities_allow_every_command` で, 漏れが無いことを確かめます.
const COMMANDS: &[&str] = &[
    "list_sentences",
    "list_tracks",
    "list_english",
    "list_words",
    "load_progress",
    "save_progress",
    "log_frontend_message",
];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)),
    )
    .expect("failed to run tauri-build");
}
