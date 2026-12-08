//! アプリケーションのエントリポイントモジュール.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

/// アプリケーションのエントリポイント.
///
/// `duo-app` ライブラリの実行関数を呼び出し, アプリケーションを起動します.
#[cfg(not(tarpaulin_include))]
fn main() {
    duo_app::run();
}
