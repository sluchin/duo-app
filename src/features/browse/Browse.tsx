import { useEffect, useRef, useState, type ReactElement } from "react";
import {
  audioUrl,
  type EnglishClip,
  type Sentence,
  type Track,
} from "../../services/tauriApi";
import { filterSentences } from "../../utils/duo";
import { isBoolean, isString, usePersistentState } from "../../utils/storage";
import { RATES } from "../player/Player";

/** {@link Browse} のプロパティ. */
export interface BrowseProps {
  /** 例文の一覧. */
  sentences: Sentence[];
  /** 音声の一覧 (セクションの範囲を知るため). */
  tracks: Track[];
  /** 例文ごとの、英語だけの音声 (和訳を読まない). */
  english: EnglishClip[];
}

/**
 * 例文を閲覧する画面.
 *
 * 英文と和訳の一覧を, セクションと検索語 (英文, 和訳, 番号) で絞れる.
 * 英語だけの音声がある例文には, 再生マークのボタン (英語だけを鳴らす) を出す.
 * 「連続」にチェックを入れると, 押した例文から, 表示している例文を, 続けて鳴らす (もう一度押すと止まる).
 * 「くり返す」にチェックを入れると, 鳴らし終えた例文を, もう一度鳴らす (「連続」のときは, 最後の例文のあとで, 最初の例文から鳴らし直す).
 * 速さは, 再生の画面と同じ選びかたで変えられる.
 * 検索語, セクション, 「連続」, 「くり返す」, 速さは, 保存して, 開き直しても戻す.
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Browse({
  sentences,
  tracks,
  english,
}: BrowseProps): ReactElement {
  const [query, setQuery] = usePersistentState("browse.query", "", isString);
  const [section, setSection] = usePersistentState(
    "browse.section",
    "",
    isString,
  );
  const [continuous, setContinuous] = usePersistentState(
    "browse.continuous",
    false,
    isBoolean,
  );
  const [loop, setLoop] = usePersistentState("browse.loop", false, isBoolean);
  const [rate, setRate] = usePersistentState(
    "browse.rate",
    1,
    (value): value is number => RATES.includes(value as number),
  );
  // 鳴らしている例文の番号.
  const [playing, setPlaying] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const playingItem = useRef<HTMLLIElement>(null);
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

  // 鳴らしている例文が見えるように, スクロールする.
  useEffect(() => {
    playingItem.current?.scrollIntoView({ block: "nearest" });
  }, [playing]);

  // 選んだ速さを当てる (音声が替わると、速さが戻る).
  useEffect(() => {
    // `<audio>` は、常に描画している.
    (audio.current as HTMLAudioElement).playbackRate = rate;
  }, [rate]);

  const play = (clip: EnglishClip): void => {
    // ボタンを押せるときは、`<audio>` が描画済み.
    const element = audio.current as HTMLAudioElement;
    element.src = audioUrl(clip.path);
    element.playbackRate = rate;
    void element.play();
    setPlaying(clip.no);
  };

  const stop = (): void => {
    (audio.current as HTMLAudioElement).pause();
    setPlaying(null);
  };

  // 鳴らし終えたとき. 「連続」なら, 表示している, 次の (英語だけの音声がある) 例文を鳴らす.
  const onEnded = (): void => {
    const at = shown.findIndex((sentence) => sentence.no === playing);
    const next = continuous
      ? shown.slice(at + 1).find((sentence) => clips.has(sentence.no))
      : undefined;
    // 「くり返す」: 「連続」なら最初の例文から, でなければ同じ例文を, もう一度鳴らす.
    const again = loop
      ? continuous
        ? shown.find((sentence) => clips.has(sentence.no))
        : shown[at]
      : undefined;
    if (at >= 0 && next) {
      play(clips.get(next.no) as EnglishClip);
    } else if (at >= 0 && again) {
      play(clips.get(again.no) as EnglishClip);
    } else {
      setPlaying(null);
    }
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
      <label>
        <input
          type="checkbox"
          checked={continuous}
          onChange={(event) => setContinuous(event.target.checked)}
        />
        連続
      </label>
      <label>
        <input
          type="checkbox"
          checked={loop}
          onChange={(event) => setLoop(event.target.checked)}
        />
        くり返す
      </label>
      <label>
        速さ
        <select
          value={rate}
          onChange={(event) => setRate(Number(event.target.value))}
        >
          {RATES.map((r) => (
            <option key={r} value={r}>
              {r}x
            </option>
          ))}
        </select>
      </label>
      <p className="count">{shown.length} 件</p>
      <ul className="sentences">
        {shown.map((sentence) => {
          const clip = clips.get(sentence.no);
          return (
            <li
              key={sentence.no}
              ref={sentence.no === playing ? playingItem : undefined}
              aria-current={sentence.no === playing ? "true" : undefined}
            >
              <span className="no">{sentence.no}</span>
              <div>
                <p className="english">{sentence.english}</p>
                <p className="japanese">{sentence.japanese}</p>
              </div>
              <div className="actions">
                {clip && (
                  <button
                    type="button"
                    aria-label={`${sentence.no} の英語を${
                      sentence.no === playing ? "止める" : "再生"
                    }`}
                    onClick={() =>
                      sentence.no === playing ? stop() : play(clip)
                    }
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      aria-hidden="true"
                    >
                      <path
                        d={
                          sentence.no === playing
                            ? "M6 6h12v12H6z"
                            : "M8 5v14l11-7z"
                        }
                        fill="currentColor"
                      />
                    </svg>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <audio ref={audio} onEnded={onEnded} />
    </section>
  );
}
