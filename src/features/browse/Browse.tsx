import { useRef, useState, type ReactElement } from "react";
import {
  audioUrl,
  type EnglishClip,
  type Sentence,
  type Track,
} from "../../services/tauriApi";
import { filterSentences, trackFor } from "../../utils/duo";

/** {@link Browse} のプロパティ. */
export interface BrowseProps {
  /** 例文の一覧. */
  sentences: Sentence[];
  /** 音声の一覧 (どの例文に音声があるかを知るため). */
  tracks: Track[];
  /** 例文ごとの、英語だけの音声 (和訳を読まない). */
  english: EnglishClip[];
  /** 「音声」を押したとき (例文の番号). 例文を含む音声を、「再生」の画面で開く. */
  onPlay: (no: number) => void;
}

/**
 * 例文を閲覧する画面.
 *
 * 英文と和訳の一覧を, セクションと検索語 (英文, 和訳, 番号) で絞れる.
 * 英語だけの音声がある例文には再生マークのボタン (英語だけを鳴らす), 音声がある例文には「音声」(「再生」の画面で開く) を出す.
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Browse({
  sentences,
  tracks,
  english,
  onPlay,
}: BrowseProps): ReactElement {
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const sections = [...new Set(tracks.map((track) => track.section))].sort(
    (a, b) => a - b,
  );
  const shown = filterSentences(sentences, query).filter(
    (sentence) =>
      section === "" ||
      tracks.some(
        (track) =>
          track.section === Number(section) &&
          track.start <= sentence.no &&
          sentence.no <= track.end,
      ),
  );
  const clips = new Map(english.map((clip) => [clip.no, clip]));

  const playEnglish = (clip: EnglishClip): void => {
    // ボタンを押せるときは、`<audio>` が描画済み.
    const element = audio.current as HTMLAudioElement;
    element.src = audioUrl(clip.path);
    void element.play();
  };

  return (
    <section className="browse">
      <select
        aria-label="セクション"
        value={section}
        onChange={(event) => setSection(event.target.value)}
      >
        <option value="">すべてのセクション</option>
        {sections.map((number) => (
          <option key={number} value={number}>
            セクション {number}
          </option>
        ))}
      </select>
      <input
        type="search"
        aria-label="検索"
        placeholder="英文、和訳、番号で検索"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p className="count">{shown.length} 件</p>
      <ul className="sentences">
        {shown.map((sentence) => {
          const clip = clips.get(sentence.no);
          return (
            <li key={sentence.no}>
              <span className="no">{sentence.no}</span>
              <div>
                <p className="english">{sentence.english}</p>
                <p className="japanese">{sentence.japanese}</p>
              </div>
              <div className="actions">
                {clip && (
                  <button
                    type="button"
                    aria-label={`${sentence.no} の英語を再生`}
                    onClick={() => playEnglish(clip)}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      aria-hidden="true"
                    >
                      <path d="M8 5v14l11-7z" fill="currentColor" />
                    </svg>
                  </button>
                )}
                {trackFor(sentence.no, tracks) && (
                  <button
                    type="button"
                    aria-label={`${sentence.no} の音声を開く`}
                    onClick={() => onPlay(sentence.no)}
                  >
                    音声
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <audio ref={audio} />
    </section>
  );
}
