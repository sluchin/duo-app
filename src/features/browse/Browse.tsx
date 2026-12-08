import { useState, type ReactElement } from "react";
import type { Sentence, Track } from "../../services/tauriApi";
import { filterSentences, trackFor } from "../../utils/duo";

/** {@link Browse} のプロパティ. */
export interface BrowseProps {
  /** 例文の一覧. */
  sentences: Sentence[];
  /** 音声の一覧 (どの例文に音声があるかを知るため). */
  tracks: Track[];
  /** 「再生」を押したとき (例文の番号). */
  onPlay: (no: number) => void;
}

/**
 * 例文を閲覧する画面.
 *
 * 英文と和訳の一覧を, 検索語 (英文, 和訳, 番号) で絞れる. 音声がある例文には「再生」を出す.
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Browse({
  sentences,
  tracks,
  onPlay,
}: BrowseProps): ReactElement {
  const [query, setQuery] = useState("");
  const shown = filterSentences(sentences, query);

  return (
    <section className="browse">
      <input
        type="search"
        aria-label="検索"
        placeholder="英文、和訳、番号で検索"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p className="count">{shown.length} 件</p>
      <ul className="sentences">
        {shown.map((sentence) => (
          <li key={sentence.no}>
            <span className="no">{sentence.no}</span>
            <div>
              <p className="english">{sentence.english}</p>
              <p className="japanese">{sentence.japanese}</p>
            </div>
            {trackFor(sentence.no, tracks) && (
              <button
                type="button"
                aria-label={`${sentence.no} を再生`}
                onClick={() => onPlay(sentence.no)}
              >
                再生
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
