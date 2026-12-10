import { useEffect, useRef, useState, type ReactElement } from "react";
import {
  audioUrl,
  type EnglishClip,
  type Sentence,
  type Word,
} from "../../services/tauriApi";
import {
  cancelSpeech,
  speak,
  speechSupported,
  type SpeechLang,
} from "../../utils/speech";

/** {@link Detail} のプロパティ. */
export interface DetailProps {
  /** 開いている例文. */
  sentence: Sentence;
  /** 例文の単語と熟語 (無ければ空). */
  words: Word[];
  /** 例文の、英語だけの音声 (無ければ `undefined`). */
  clip?: EnglishClip;
  /** 前の例文があるか. */
  hasPrevious: boolean;
  /** 次の例文があるか. */
  hasNext: boolean;
  /** 「戻る」を押したとき. */
  onBack: () => void;
  /** 「前」「次」を押したとき (前は -1, 次は 1). */
  onMove: (step: -1 | 1) => void;
}

/** 単語 1 つと、その単語を使う熟語. */
interface Entry {
  /** 見出し語. */
  word: string;
  /** 意味. */
  meaning: string;
  /** 品詞. */
  pos: string;
  /** 発音記号. */
  pronunciation: string;
  /** この単語を使う熟語. */
  idioms: Word[];
}

/**
 * 単語ごとに、その単語を使う熟語をまとめる.
 *
 * 熟語は、中心になる単語の下に入れる. 例文に、その単語がなければ、熟語に付けた意味と品詞で、単語を足す.
 * 中心になる単語がない熟語は、`rest` に分ける.
 *
 * @param words - 例文の単語と熟語.
 * @returns 単語ごとのまとまりと、中心のない熟語.
 */
function groupWords(words: Word[]): { entries: Entry[]; rest: Word[] } {
  const entries: Entry[] = [];
  const rest: Word[] = [];
  const find = (word: string): Entry | undefined =>
    entries.find((entry) => entry.word.toLowerCase() === word.toLowerCase());
  for (const word of words) {
    if (!word.idiom) {
      entries.push({
        word: word.word,
        meaning: word.meaning,
        pos: word.pos,
        pronunciation: word.pronunciation,
        idioms: [],
      });
    }
  }
  for (const word of words) {
    if (!word.idiom) {
      continue;
    }
    if (word.head === "") {
      rest.push(word);
      continue;
    }
    const entry = find(word.head) ?? {
      word: word.head,
      meaning: word.headMeaning,
      pos: word.headPos,
      pronunciation: word.headPronunciation,
      idioms: [],
    };
    if (!entries.includes(entry)) {
      entries.push(entry);
    }
    entry.idioms.push(word);
  }
  return { entries, rest };
}

/**
 * 単語の一覧 (辞書のように, 見出し語, 品詞, 意味を並べ, 単語の下に, その単語を使う熟語を入れる).
 *
 * @param props - 一覧.
 * @returns 一覧.
 */
function EntryList({ entries }: { entries: Entry[] }): ReactElement {
  return (
    <dl className="dictionary">
      {entries.map((entry) => (
        <div key={entry.word}>
          <dt>
            {entry.word}
            <span className="ipa">/{entry.pronunciation}/</span>
            {entry.pos !== "" && (
              <span className="pos" title={entry.pos} aria-label={entry.pos}>
                {entry.pos[0]}
              </span>
            )}
          </dt>
          <dd>
            {entry.meaning}
            {entry.idioms.length > 0 && (
              <dl className="idioms">
                {entry.idioms.map((idiom) => (
                  <div key={idiom.word}>
                    <dt>{idiom.word}</dt>
                    <dd>{idiom.meaning}</dd>
                  </div>
                ))}
              </dl>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * 中心になる単語のない熟語の一覧.
 *
 * @param props - 一覧.
 * @returns 一覧.
 */
function IdiomList({ idioms }: { idioms: Word[] }): ReactElement {
  return (
    <dl className="dictionary">
      {idioms.map((idiom) => (
        <div key={idiom.word}>
          <dt>{idiom.word}</dt>
          <dd>{idiom.meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * 例文の詳細の画面.
 *
 * 英文と和訳のあとに, 例文に出てくる単語を, 辞書のように (見出し語, 発音記号, 品詞, 意味で) 出す.
 * 熟語は, 中心になる単語の下に, 意味とともに入れる (中心のない熟語は, 「熟語」に分ける).
 * 英語だけの音声があれば, 再生マークのボタンで鳴らす.
 * 「全部」のボタンは, 英文に続けて, 和訳, 単語と意味, 熟語と意味を, 端末の読み上げで順に鳴らす (読み上げが使えないときは出さない).
 * 品詞は, 一文字 (名, 動, 形 など) で出す (全体の名前は, 長押しの表示と, 読み上げ用の名前).
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Detail({
  sentence,
  words,
  clip,
  hasPrevious,
  hasNext,
  onBack,
  onMove,
}: DetailProps): ReactElement {
  const audio = useRef<HTMLAudioElement>(null);
  const { entries, rest } = groupWords(words);
  // 鳴らしているもの (英文だけ, 全部). 止めると, 進行中の再生の続きを捨てる.
  const [mode, setMode] = useState<"english" | "all" | null>(null);
  const run = useRef(0);

  // 画面を閉じる (別の例文へ移る) ときは, 読み上げを止める.
  useEffect(
    () => () => {
      run.current += 1;
      if (speechSupported()) {
        cancelSpeech();
      }
    },
    [],
  );

  const stop = (): void => {
    run.current += 1;
    (audio.current as HTMLAudioElement).pause();
    if (speechSupported()) {
      cancelSpeech();
    }
    setMode(null);
  };

  // 英語だけの音声を鳴らして, 終わるまで待つ.
  const playClip = (path: string): Promise<void> =>
    new Promise((resolve) => {
      // ボタンを押せるときは、`<audio>` が描画済み.
      const element = audio.current as HTMLAudioElement;
      element.src = audioUrl(path);
      element.onended = () => resolve();
      element.onerror = () => resolve();
      void element.play();
    });

  // 英文 (音声があれば音声) から, 全部なら, 和訳, 単語と意味, 熟語と意味の順に鳴らす.
  const start = async (all: boolean): Promise<void> => {
    run.current += 1;
    const id = run.current;
    setMode(all ? "all" : "english");
    if (clip) {
      await playClip(clip.path);
    } else {
      await speak(sentence.english, "en-US");
    }
    if (all) {
      const script: [string, SpeechLang][] = [[sentence.japanese, "ja-JP"]];
      for (const entry of entries) {
        script.push([entry.word, "en-US"], [entry.meaning, "ja-JP"]);
        for (const idiom of entry.idioms) {
          script.push([idiom.word, "en-US"], [idiom.meaning, "ja-JP"]);
        }
      }
      for (const idiom of rest) {
        script.push([idiom.word, "en-US"], [idiom.meaning, "ja-JP"]);
      }
      for (const [text, lang] of script) {
        if (run.current !== id) {
          return;
        }
        await speak(text, lang);
      }
    }
    if (run.current === id) {
      setMode(null);
    }
  };
  return (
    <section className="detail">
      <div className="detail-controls">
        <button type="button" onClick={onBack}>
          戻る
        </button>
        <button
          type="button"
          disabled={!hasPrevious}
          onClick={() => onMove(-1)}
        >
          前の例文
        </button>
        <button type="button" disabled={!hasNext} onClick={() => onMove(1)}>
          次の例文
        </button>
      </div>
      <p className="no">No.{sentence.no}</p>
      <p className="english">
        {sentence.english}
        {clip && (
          <button
            type="button"
            className="play"
            aria-label={mode === "english" ? "英語を止める" : "英語を再生"}
            onClick={() => (mode === "english" ? stop() : void start(false))}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                d={mode === "english" ? "M6 6h12v12H6z" : "M8 5v14l11-7z"}
                fill="currentColor"
              />
            </svg>
          </button>
        )}
        {speechSupported() && (
          <button
            type="button"
            className="play"
            aria-label={mode === "all" ? "全部を止める" : "全部を再生"}
            onClick={() => (mode === "all" ? stop() : void start(true))}
          >
            {mode === "all" ? "■ 全部" : "▶ 全部"}
          </button>
        )}
      </p>
      <audio ref={audio} />
      <p className="japanese">{sentence.japanese}</p>
      {words.length === 0 && <p className="empty">単語の情報はありません。</p>}
      {entries.length > 0 && <EntryList entries={entries} />}
      {rest.length > 0 && (
        <section>
          <h3>熟語</h3>
          <IdiomList idioms={rest} />
        </section>
      )}
    </section>
  );
}
