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

/**
 * 単語と熟語の一覧 (辞書のように, 見出し語と意味を並べる).
 *
 * @param props - 見出しと, 一覧.
 * @returns 一覧. 1 つも無ければ何も出さない.
 */
function WordList({
  title,
  words,
}: {
  title: string;
  words: Word[];
}): ReactElement | null {
  if (words.length === 0) {
    return null;
  }
  return (
    <section>
      <h3>{title}</h3>
      <dl className="dictionary">
        {words.map((word) => (
          <div key={word.word}>
            <dt>
              {word.word}
              {word.pos !== "" && <span className="pos">{word.pos}</span>}
            </dt>
            <dd>{word.meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * 例文の詳細の画面.
 *
 * 英文と和訳のあとに, 例文に出てくる単語と熟語を, 辞書のように (見出し語, 単語の品詞, 意味で) 出す.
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
      <WordList title="単語" words={words.filter((word) => !word.idiom)} />
      <WordList title="熟語" words={words.filter((word) => word.idiom)} />
    </section>
  );
}
