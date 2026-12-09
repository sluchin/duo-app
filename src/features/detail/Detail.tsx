import type { ReactElement } from "react";
import type { Sentence, Word } from "../../services/tauriApi";

/** {@link Detail} のプロパティ. */
export interface DetailProps {
  /** 開いている例文. */
  sentence: Sentence;
  /** 例文の単語と熟語 (無ければ空). */
  words: Word[];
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
            <dt>{word.word}</dt>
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
 * 英文と和訳のあとに, 例文に出てくる単語と熟語を, 辞書のように (見出し語と意味で) 出す.
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Detail({
  sentence,
  words,
  hasPrevious,
  hasNext,
  onBack,
  onMove,
}: DetailProps): ReactElement {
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
      <p className="english">{sentence.english}</p>
      <p className="japanese">{sentence.japanese}</p>
      {words.length === 0 && <p className="empty">単語の情報はありません。</p>}
      <WordList title="単語" words={words.filter((word) => !word.idiom)} />
      <WordList title="熟語" words={words.filter((word) => word.idiom)} />
    </section>
  );
}
