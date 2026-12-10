//! `duo` のテスト.

use duo_app::duo::{
    list_english_in, list_tracks_in, load_progress_from, parse_sentences, parse_track_name,
    parse_words, progress_path, save_progress_to, Progress, Record,
};

/// 番号つきの英文と和訳を, タブで分けて読めること (BOM, CRLF, 引用符つきの行を含む).
#[test]
fn test_parse_sentences_reads_the_numbered_lines() {
    let text = "\u{feff}2.Take it easy.\t2.気楽にいこう。\r\n\r\n\"1.Hello, \"\"world\"\".\"\t1.こんにちは。\r\n";
    let sentences = parse_sentences(text).unwrap();
    assert_eq!(sentences.len(), 2);
    assert_eq!(sentences[0].no, 1);
    assert_eq!(sentences[0].english, "Hello, \"world\".");
    assert_eq!(sentences[0].japanese, "こんにちは。");
    assert_eq!(sentences[1].no, 2);
    assert_eq!(sentences[1].english, "Take it easy.");
}

/// 番号のあとの `.` が無い行 (元のデータにある) も読めること.
#[test]
fn test_parse_sentences_accepts_a_missing_dot() {
    let sentences = parse_sentences("\"8\"\"Natto\"\" smells.\"\t8.納豆。").unwrap();
    assert_eq!(sentences[0].no, 8);
    assert_eq!(sentences[0].english, "\"Natto\" smells.");
    // 番号の前に `.` がある行 (元のデータにある).
    let sentences = parse_sentences("\".69While I ran.\"\t69.走った。").unwrap();
    assert_eq!(
        (sentences[0].no, sentences[0].english.as_str()),
        (69, "While I ran.")
    );
}

/// 読めない行があると, 行の番号つきで失敗すること.
#[test]
fn test_parse_sentences_rejects_a_broken_line() {
    for text in ["1.only english", "x.a\t1.b", "1.a\tb"] {
        let error = parse_sentences(text).unwrap_err();
        assert!(error.contains("line 1"), "{error}");
    }
    assert!(parse_sentences("").unwrap().is_empty());
}

/// 音声のファイル名から, セクションと範囲を読めること.
#[test]
fn test_parse_track_name() {
    assert_eq!(parse_track_name("01 - 001-002.ogg"), Some((1, 1, 2)));
    assert_eq!(parse_track_name("15 - 240.ogg"), Some((15, 240, 240)));
    for name in [
        "duo.jpg",
        "duo_kiso.m3u",
        "01 - 003-002.ogg",
        "xx - 001.ogg",
        "01 - a-b.ogg",
        "01 - x.ogg",
        "01.ogg",
    ] {
        assert_eq!(parse_track_name(name), None, "{name}");
    }
}

/// 音声のディレクトリから, 範囲の順の一覧を作れること. 形の違うファイルと, 無いディレクトリは空.
#[test]
fn test_list_tracks_in_sorts_by_range() {
    let dir = tempfile::tempdir().unwrap();
    // セクションごとのディレクトリの下 (セクションは, ディレクトリの名前) と, 直下 (セクションは, ファイル名の先頭の数) の, どちらも読めること.
    for name in [
        "02/09 - 003-004.ogg",
        "01/01 - 001-002.ogg",
        "07 - 005.ogg",
        "duo.jpg",
    ] {
        let path = dir.path().join(name);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, b"").unwrap();
    }
    let tracks = list_tracks_in(dir.path());
    assert_eq!(tracks.len(), 3);
    assert_eq!(
        (tracks[0].section, tracks[0].start, tracks[0].end),
        (1, 1, 2)
    );
    assert_eq!(tracks[1].section, 2);
    assert_eq!((tracks[2].section, tracks[2].start), (7, 5));
    assert!(tracks[0].path.ends_with("01 - 001-002.ogg"));
    assert_eq!(tracks[1].start, 3);
    assert!(list_tracks_in(&dir.path().join("none")).is_empty());
}

/// 英語だけの音声を, 番号の昇順に一覧にすること. 形の違う名前と, ディレクトリが無いときは, 含めない.
#[test]
fn test_list_english_in_sorts_by_number() {
    let dir = tempfile::tempdir().unwrap();
    for name in ["01/010.ogg", "01/002.ogg", "x.ogg", "01/003.txt"] {
        let path = dir.path().join(name);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, b"").unwrap();
    }
    let clips = list_english_in(dir.path());
    assert_eq!(clips.len(), 2);
    assert_eq!(clips[0].no, 2);
    assert!(clips[0].path.ends_with("002.ogg"));
    assert_eq!(clips[1].no, 10);
    assert!(list_english_in(&dir.path().join("none")).is_empty());
}

/// 記録を保存して読めること. 無いときと壊れているときは, 空.
#[test]
fn test_progress_round_trip() {
    let dir = tempfile::tempdir().unwrap();
    assert_eq!(load_progress_from(dir.path()), Progress::default());
    let progress = Progress {
        records: vec![Record {
            no: 3,
            correct: 2,
            wrong: 1,
        }],
    };
    let nested = dir.path().join("a/b");
    save_progress_to(&nested, &progress).unwrap();
    assert_eq!(load_progress_from(&nested), progress);
    std::fs::write(progress_path(&nested), "{broken").unwrap();
    assert_eq!(load_progress_from(&nested), Progress::default());
}

/// 書けないときは, 失敗すること.
#[test]
fn test_save_progress_fails_when_the_directory_is_a_file() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("file");
    std::fs::write(&file, b"").unwrap();
    assert!(save_progress_to(&file, &Progress::default()).is_err());
    // 記録のファイルの場所が, ディレクトリのとき.
    let blocked = dir.path().join("blocked");
    std::fs::create_dir_all(progress_path(&blocked)).unwrap();
    assert!(save_progress_to(&blocked, &Progress::default()).is_err());
}

/// 同梱する例文 (`data/sentences.txt`) が, 1 から 560 まで読めること.
#[test]
fn test_bundled_sentences_cover_one_to_560() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../data/sentences.txt");
    let sentences = parse_sentences(&std::fs::read_to_string(path).unwrap()).unwrap();
    assert_eq!(sentences.len(), 560);
    for (index, sentence) in sentences.iter().enumerate() {
        assert_eq!(sentence.no as usize, index + 1);
        assert!(!sentence.english.is_empty() && !sentence.japanese.is_empty());
    }
}

/// 単語と熟語を, 例文の番号の昇順で読めること.
#[test]
fn test_parse_words_sorts_by_number() {
    let text = r#"{"10":[{"w":"take care of","m":"世話をする","i":true,"h":"care","hm":"世話","hp":"名詞","hr":"kɛr"}],"2":[{"w":"respect","m":"尊重する","i":false,"p":"動詞","r":"rɪˈspɛkt"}]}"#;
    let all = parse_words(text).unwrap();
    assert_eq!(all.len(), 2);
    assert_eq!(all[0].no, 2);
    assert_eq!(all[0].words[0].word, "respect");
    assert_eq!(all[0].words[0].meaning, "尊重する");
    assert!(!all[0].words[0].idiom);
    assert_eq!(all[0].words[0].pos, "動詞");
    assert_eq!(all[1].no, 10);
    assert!(all[1].words[0].idiom);
    assert_eq!(all[1].words[0].pos, "");
    assert_eq!(all[1].words[0].head, "care");
    assert_eq!(all[1].words[0].head_meaning, "世話");
    assert_eq!(all[1].words[0].head_pos, "名詞");
    assert_eq!(all[0].words[0].head, "");
    assert_eq!(all[0].words[0].pronunciation, "rɪˈspɛkt");
    assert_eq!(all[1].words[0].head_pronunciation, "kɛr");
    assert_eq!(all[1].words[0].pronunciation, "");
}

/// 形が違うとき (壊れた JSON, 番号でないキー) は, 失敗すること.
#[test]
fn test_parse_words_rejects_a_broken_file() {
    assert!(parse_words("{broken").unwrap_err().contains("words"));
    let error = parse_words(r#"{"x":[]}"#).unwrap_err();
    assert!(error.contains("sentence number"), "{error}");
}

/// 同梱する単語と熟語 (`data/words.json`) が, 1 から 560 の例文のすべてにあること.
#[test]
fn test_bundled_words_cover_one_to_560() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../data/words.json");
    let all = parse_words(&std::fs::read_to_string(path).unwrap()).unwrap();
    assert_eq!(all.len(), 560);
    for (index, entry) in all.iter().enumerate() {
        assert_eq!(entry.no as usize, index + 1);
        assert!(!entry.words.is_empty());
        for word in &entry.words {
            assert!(!word.word.is_empty() && !word.meaning.is_empty());
            // 単語には品詞があり, 熟語には無い.
            assert_eq!(word.pos.is_empty(), word.idiom, "{}", word.word);
            // 熟語の中心の単語は、意味と品詞がそろっている (単語には無い).
            assert_eq!(word.head.is_empty(), word.head_meaning.is_empty());
            assert_eq!(word.head.is_empty(), word.head_pos.is_empty());
            assert!(word.idiom || word.head.is_empty(), "{}", word.word);
            // 発音記号は、単語と、熟語の中心の単語にある.
            assert_eq!(word.pronunciation.is_empty(), word.idiom, "{}", word.word);
            assert_eq!(word.head.is_empty(), word.head_pronunciation.is_empty());
        }
    }
}
