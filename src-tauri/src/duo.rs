//! DUO 3.0 の例文と音声のファイルを読むモジュール (Tauri に依存しない).
//!
//! 例文は, `data/sentences.txt` (UTF-8, 1 行に 1 文. `<番号>.<英文>` と `<番号>.<和訳>` を, タブで区切る).
//! 音声は, `data/audio/<セクション> - <始まりの番号>-<終わりの番号>.ogg` (1 文だけのときは `<番号>.ogg`).
//! 例文ごとの、英語だけの音声は, `data/english/<番号 (3 桁)>.ogg`.

use serde::{Deserialize, Serialize};
use specta::Type;
use std::path::Path;

/// 例文 1 つ.
#[derive(Serialize, Type, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Sentence {
    /// 例文の番号 (1 から 560).
    pub no: u32,
    /// 英文.
    pub english: String,
    /// 和訳.
    pub japanese: String,
}

/// 例文に出てくる, 単語か熟語 1 つ.
#[derive(Serialize, Type, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Word {
    /// 見出し語 (単語は原形. 熟語は, `take care of` のような形).
    pub word: String,
    /// 例文の中での意味.
    pub meaning: String,
    /// 熟語か (単語なら `false`).
    pub idiom: bool,
    /// 品詞 (`名詞`, `動詞` など. 例文の中での品詞. 熟語は空).
    pub pos: String,
    /// 熟語の中心になる単語 (単語や、中心の無い熟語は空).
    pub head: String,
    /// 中心になる単語の意味 (`head` が空なら空).
    pub head_meaning: String,
    /// 中心になる単語の品詞 (`head` が空なら空).
    pub head_pos: String,
    /// 発音記号 (IPA. 単語だけ. 熟語は空).
    pub pronunciation: String,
    /// 中心になる単語の発音記号 (`head` が空なら空).
    pub head_pronunciation: String,
}

/// 例文 1 つの, 単語と熟語.
#[derive(Serialize, Type, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SentenceWords {
    /// 例文の番号.
    pub no: u32,
    /// 単語と熟語 (例文に出てくる順).
    pub words: Vec<Word>,
}

/// 音声のファイル 1 つが読む, 例文の範囲.
#[derive(Serialize, Type, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    /// セクションの番号 (ファイル名の先頭).
    pub section: u32,
    /// 範囲の最初の例文の番号.
    pub start: u32,
    /// 範囲の最後の例文の番号 (1 文だけなら, `start` と同じ).
    pub end: u32,
    /// 音声ファイルの絶対パス.
    pub path: String,
}

/// 例文 1 つの, 英語だけの音声.
#[derive(Serialize, Type, Debug, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EnglishClip {
    /// 例文の番号.
    pub no: u32,
    /// 音声ファイルの絶対パス.
    pub path: String,
}

/// 例文 1 つの, 暗記テストの記録.
#[derive(Serialize, Deserialize, Type, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Record {
    /// 例文の番号.
    pub no: u32,
    /// 覚えていた回数.
    pub correct: u32,
    /// 覚えていなかった回数.
    pub wrong: u32,
}

/// 暗記テストの記録 (例文の番号の昇順).
#[derive(Serialize, Deserialize, Type, Debug, Clone, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    /// 例文ごとの記録.
    pub records: Vec<Record>,
}

/// 前に付いた番号 (`12.`. 番号のあとの `.` は無くてもよく, 番号の前に `.` があってもよい) を外します.
///
/// # Arguments
///
/// * `field` - 番号つきの文 (CSV の引用符で囲まれていてもよい).
///
/// # Returns
///
/// `(番号, 文)`. 番号が読めなければ, `None`.
fn split_number(field: &str) -> Option<(u32, String)> {
    let field = field.trim();
    // CSV の引用符 (`"..."`, 中の `"` は `""`) を外す.
    let text = match field.strip_prefix('"').and_then(|f| f.strip_suffix('"')) {
        Some(inner) => inner.replace("\"\"", "\""),
        None => field.to_string(),
    };
    // 番号のあとの `.` は, 無いデータもある (`8"Natto" smells ...`).
    let text = text.trim_start_matches(['.', ' ']);
    let digits = text.chars().take_while(char::is_ascii_digit).count();
    let (number, rest) = text.split_at(digits);
    let rest = rest.strip_prefix('.').unwrap_or(rest);
    Some((number.parse().ok()?, rest.trim().to_string()))
}

/// 例文のファイルの中身を読みます.
///
/// # Arguments
///
/// * `text` - ファイルの中身 (先頭の BOM と, CRLF があってもよい).
///
/// # Returns
///
/// 番号の昇順の例文. 空の行は飛ばす. 読めない行があれば, [`Err`] (行の番号つき).
pub fn parse_sentences(text: &str) -> Result<Vec<Sentence>, String> {
    let text = text.trim_start_matches('\u{feff}');
    let mut sentences = Vec::new();
    for (index, line) in text.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        let parsed = line.split_once('\t').and_then(|(english, japanese)| {
            Some((split_number(english)?, split_number(japanese)?))
        });
        let Some(((no, english), (_, japanese))) = parsed else {
            return Err(format!("Could not read the line {}: {line:?}", index + 1));
        };
        sentences.push(Sentence {
            no,
            english,
            japanese,
        });
    }
    sentences.sort_by_key(|sentence| sentence.no);
    Ok(sentences)
}

/// `words.json` の, 単語か熟語 1 つ (キーを短くして, ファイルを小さくしている).
#[derive(Deserialize)]
struct RawWord {
    /// 見出し語.
    w: String,
    /// 意味.
    m: String,
    /// 熟語か.
    i: bool,
    /// 品詞 (熟語は無い).
    #[serde(default)]
    p: String,
    /// 熟語の中心になる単語 (無ければ空).
    #[serde(default)]
    h: String,
    /// 中心になる単語の意味.
    #[serde(default)]
    hm: String,
    /// 中心になる単語の品詞.
    #[serde(default)]
    hp: String,
    /// 発音記号 (単語だけ).
    #[serde(default)]
    r: String,
    /// 中心になる単語の発音記号.
    #[serde(default)]
    hr: String,
}

/// 単語と熟語のファイル (`data/words.json`) を読みます.
///
/// # Arguments
///
/// * `text` - ファイルの中身 (`{"<例文の番号>": [{"w": 見出し語, "m": 意味, "i": 熟語か, "p": 品詞, "h": 熟語の中心の単語, "hm": その意味, "hp": その品詞, "r": 発音記号, "hr": 中心の単語の発音記号}, ...], ...}`).
///
/// # Returns
///
/// 例文の番号の昇順の一覧. 形が違うときは, [`Err`] (表示用の理由).
pub fn parse_words(text: &str) -> Result<Vec<SentenceWords>, String> {
    let raw: std::collections::BTreeMap<String, Vec<RawWord>> =
        serde_json::from_str(text).map_err(|e| format!("Could not read the words: {e}"))?;
    let mut all = Vec::new();
    for (key, words) in raw {
        let no = key
            .parse()
            .map_err(|_| format!("Could not read the sentence number: {key:?}"))?;
        let words = words
            .into_iter()
            .map(|word| Word {
                word: word.w,
                meaning: word.m,
                idiom: word.i,
                pos: word.p,
                head: word.h,
                head_meaning: word.hm,
                head_pos: word.hp,
                pronunciation: word.r,
                head_pronunciation: word.hr,
            })
            .collect();
        all.push(SentenceWords { no, words });
    }
    all.sort_by_key(|entry| entry.no);
    Ok(all)
}

/// 音声のファイル名から, 読む範囲を取り出します.
///
/// # Arguments
///
/// * `name` - ファイル名 (`01 - 001-002.ogg`, `05 - 009.ogg`).
///
/// # Returns
///
/// `(セクション, 最初の番号, 最後の番号)`. 形が違うファイル名は, `None`.
pub fn parse_track_name(name: &str) -> Option<(u32, u32, u32)> {
    let stem = name.strip_suffix(".ogg")?;
    let (section, range) = stem.split_once(" - ")?;
    let (start, end) = match range.split_once('-') {
        Some((start, end)) => (start.parse().ok()?, end.parse().ok()?),
        None => {
            let number = range.parse().ok()?;
            (number, number)
        }
    };
    (start <= end).then_some((section.parse().ok()?, start, end))
}

/// ディレクトリと, その下のディレクトリ (セクションごと) にある, ファイルの名前と場所を集めます.
///
/// # Arguments
///
/// * `dir` - 探すディレクトリ.
///
/// # Returns
///
/// (ファイル名, パス) の一覧. ディレクトリが無いときは, 空.
fn files_in(dir: &Path) -> Vec<(String, std::path::PathBuf)> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut files = Vec::new();
    for entry in entries.filter_map(Result::ok) {
        let path = entry.path();
        if path.is_dir() {
            files.extend(files_in(&path));
        } else if let Ok(name) = entry.file_name().into_string() {
            files.push((name, path));
        }
    }
    files
}

/// 音声のディレクトリにある, 音声のファイルを一覧にします.
///
/// # Arguments
///
/// * `dir` - 音声のディレクトリ (セクションごとのディレクトリの下も探す).
///
/// # Returns
///
/// 最初の番号の昇順の一覧. ディレクトリが無いときと, 形の違う名前のファイルは, 含めない.
pub fn list_tracks_in(dir: &Path) -> Vec<Track> {
    let mut tracks: Vec<Track> = files_in(dir)
        .into_iter()
        .filter_map(|(name, path)| {
            let (number, start, end) = parse_track_name(&name)?;
            // セクションは, 置いてあるディレクトリの名前 (`09/` なら 9). 名前が数字でなければ, ファイル名の先頭の数.
            let section = path
                .parent()
                .and_then(Path::file_name)
                .and_then(|dir| dir.to_str()?.parse().ok())
                .unwrap_or(number);
            Some(Track {
                section,
                start,
                end,
                path: path.display().to_string(),
            })
        })
        .collect();
    tracks.sort_by_key(|track| track.start);
    tracks
}

/// 英語だけの音声のディレクトリにある, 音声のファイルを一覧にします.
///
/// # Arguments
///
/// * `dir` - 英語だけの音声のディレクトリ (セクションごとのディレクトリの下の `<番号>.ogg`).
///
/// # Returns
///
/// 番号の昇順の一覧. ディレクトリが無いときと, 形の違う名前のファイルは, 含めない.
pub fn list_english_in(dir: &Path) -> Vec<EnglishClip> {
    let mut clips: Vec<EnglishClip> = files_in(dir)
        .into_iter()
        .filter_map(|(name, path)| {
            let no = name.strip_suffix(".ogg")?.parse().ok()?;
            Some(EnglishClip {
                no,
                path: path.display().to_string(),
            })
        })
        .collect();
    clips.sort_by_key(|clip| clip.no);
    clips
}

/// 暗記テストの記録のファイルのパス.
///
/// # Arguments
///
/// * `data_dir` - アプリのデータディレクトリ.
///
/// # Returns
///
/// `<data_dir>/progress.json`.
pub fn progress_path(data_dir: &Path) -> std::path::PathBuf {
    data_dir.join("progress.json")
}

/// 暗記テストの記録を読みます.
///
/// # Arguments
///
/// * `data_dir` - アプリのデータディレクトリ.
///
/// # Returns
///
/// 記録. ファイルが無い, または読めないときは, 空の記録.
pub fn load_progress_from(data_dir: &Path) -> Progress {
    std::fs::read_to_string(progress_path(data_dir))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// 暗記テストの記録を保存します.
///
/// # Arguments
///
/// * `data_dir` - アプリのデータディレクトリ (無ければ作る).
/// * `progress` - 保存する記録.
///
/// # Returns
///
/// 書けなければ, [`Err`] (理由).
pub fn save_progress_to(data_dir: &Path, progress: &Progress) -> Result<(), String> {
    std::fs::create_dir_all(data_dir)
        .map_err(|e| format!("Could not create {}: {e}", data_dir.display()))?;
    let text = serde_json::to_string_pretty(progress).map_err(|e| e.to_string())?;
    let path = progress_path(data_dir);
    std::fs::write(&path, text).map_err(|e| format!("Could not write {}: {e}", path.display()))
}
