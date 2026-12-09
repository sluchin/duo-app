//! 例文と音声の一覧を返すコマンド.
//!
//! 例文は実行ファイルに埋め込み, 音声は, アプリに同梱した資源 (`data/audio/`) から読みます.

use crate::duo::{
    list_english_in, list_tracks_in, parse_sentences, parse_words, EnglishClip, Sentence,
    SentenceWords, Track,
};
use tauri::{AppHandle, Manager};

/// 例文のファイルの中身 (実行ファイルに埋め込む. Android と iOS では, 同梱した資源を `std::fs` で読めないため).
const SENTENCES: &str = include_str!("../../../data/sentences.txt");

/// 単語と熟語のファイルの中身 (例文と同じく, 実行ファイルに埋め込む).
const WORDS: &str = include_str!("../../../data/words.json");

/// 同梱した資源のディレクトリ (`data/`) を返します.
#[cfg(not(tarpaulin_include))]
fn data_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    app.path()
        .resource_dir()
        .map(|dir| dir.join("data"))
        .map_err(|e| e.to_string())
}

/// 例文を, 番号の昇順で返します.
///
/// # Returns
///
/// 例文の一覧. 形が違うときは, [`Err`] (表示用の理由).
#[cfg(not(tarpaulin_include))]
#[tauri::command(async)]
#[specta::specta]
pub fn list_sentences() -> Result<Vec<Sentence>, String> {
    parse_sentences(SENTENCES)
}

/// 例文ごとの, 単語と熟語を, 番号の昇順で返します.
///
/// # Returns
///
/// 単語と熟語の一覧. 形が違うときは, [`Err`] (表示用の理由).
#[cfg(not(tarpaulin_include))]
#[tauri::command(async)]
#[specta::specta]
pub fn list_words() -> Result<Vec<SentenceWords>, String> {
    parse_words(WORDS)
}

/// 音声のファイルを, 読む範囲の順で返します (デスクトップ).
///
/// Android と iOS では, 同梱した資源を読めないので, 空になります (フロントエンドが, `audio/tracks.json` から読みます).
///
/// # Arguments
///
/// * `app` - アプリのハンドル.
///
/// # Returns
///
/// 音声の一覧 (音声を同梱していなければ, 空).
#[cfg(not(tarpaulin_include))]
#[tauri::command(async)]
#[specta::specta]
pub fn list_tracks(app: AppHandle) -> Result<Vec<Track>, String> {
    Ok(list_tracks_in(&data_dir(&app)?.join("audio")))
}

/// 例文ごとの、英語だけの音声のファイルを, 番号の昇順で返します (デスクトップ).
///
/// Android と iOS では, 同梱した資源を読めないので, 空になります (フロントエンドが, `english/clips.json` から読みます).
///
/// # Arguments
///
/// * `app` - アプリのハンドル.
///
/// # Returns
///
/// 音声の一覧 (同梱していなければ, 空).
#[cfg(not(tarpaulin_include))]
#[tauri::command(async)]
#[specta::specta]
pub fn list_english(app: AppHandle) -> Result<Vec<EnglishClip>, String> {
    Ok(list_english_in(&data_dir(&app)?.join("english")))
}
