import { useRef, type ReactElement } from "react";
import {
  audioUrl,
  type EnglishClip,
  type Sentence,
  type Word,
} from "../../services/tauriApi";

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
            {entry.pos !== "" && <span className="pos">{entry.pos}</span>}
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
 * 英文と和訳のあとに, 例文に出てくる単語を, 辞書のように (見出し語, 品詞, 意味で) 出す.
 * 熟語は, 中心になる単語の下に, 意味とともに入れる (中心のない熟語は, 「熟語」に分ける).
 * 英語だけの音声があれば, 再生マークのボタンで鳴らす.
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
            aria-label="英語を再生"
            onClick={() => {
              // ボタンを押せるときは、`<audio>` が描画済み.
              const element = audio.current as HTMLAudioElement;
              element.src = audioUrl(clip.path);
              void element.play();
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M8 5v14l11-7z" fill="currentColor" />
            </svg>
          </button>
        )}
      </p>
      <audio ref={audio} />
      <p className="japanese">{sentence.japanese}</p>
      {words.length === 0 && <p className="empty">単語の情報はありません。</p>}
      {entries.length > 0 && (
        <section>
          <h3>単語</h3>
          <EntryList entries={entries} />
        </section>
      )}
      {rest.length > 0 && (
        <section>
          <h3>熟語</h3>
          <IdiomList idioms={rest} />
        </section>
      )}
    </section>
  );
}
