import { useEffect, useRef, useState, type ReactElement } from "react";
import { audioUrl, type Sentence, type Track } from "../../services/tauriApi";
import { sentencesOf } from "../../utils/duo";

/** 再生の速さの選択肢. */
export const RATES = [0.75, 1, 1.25, 1.5];

/** {@link Player} のプロパティ. */
export interface PlayerProps {
  /** 例文の一覧. */
  sentences: Sentence[];
  /** 音声の一覧 (読む範囲の順). */
  tracks: Track[];
  /** 最初に選ぶ音声の位置. */
  initialIndex?: number;
}

/**
 * 音声を再生する画面.
 *
 * 音声を選んで, 再生, 一時停止, くり返し, 速さの変更, 続けて次の音声の再生ができる.
 * 再生中の音声が読む例文を, 下に出す (和訳は隠せる).
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Player({
  sentences,
  tracks,
  initialIndex = 0,
}: PlayerProps): ReactElement {
  const [index, setIndex] = useState(initialIndex);
  const [loop, setLoop] = useState(false);
  const [rate, setRate] = useState(1);
  const [hideJapanese, setHideJapanese] = useState(false);
  // 音声の終わりで次へ進んだあとは, 次の音声も続けて再生する.
  const [autoplay, setAutoplay] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  // 音声が替わると速さが戻るので, 選んだ速さを当て直す.
  useEffect(() => {
    if (audio.current) {
      audio.current.playbackRate = rate;
    }
  }, [rate, index]);

  if (tracks.length === 0) {
    return (
      <p className="empty">
        音声が入っていません。`npm run data:import`
        で、音声を取り込んでから、ビルドしてください。
      </p>
    );
  }

  const track = tracks[index];
  const label = (t: Track): string =>
    `${String(t.section).padStart(2, "0")} - ${
      t.start === t.end ? t.start : `${t.start}~${t.end}`
    }`;

  return (
    <section className="player">
      <div className="player-controls">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          前
        </button>
        <select
          aria-label="音声"
          value={index}
          onChange={(event) => setIndex(Number(event.target.value))}
        >
          {tracks.map((t, i) => (
            <option key={t.path} value={i}>
              {label(t)}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={index === tracks.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          次
        </button>
      </div>
      <audio
        ref={audio}
        key={track.path}
        controls
        loop={loop}
        autoPlay={autoplay}
        src={audioUrl(track.path)}
        onEnded={() => {
          if (!loop && index < tracks.length - 1) {
            setAutoplay(true);
            setIndex(index + 1);
          }
        }}
      />
      <div className="player-options">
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
        <label>
          <input
            type="checkbox"
            checked={hideJapanese}
            onChange={(event) => setHideJapanese(event.target.checked)}
          />
          和訳を隠す
        </label>
      </div>
      <ol className="sentences">
        {sentencesOf(track, sentences).map((sentence) => (
          <li key={sentence.no} value={sentence.no}>
            <p className="english">{sentence.english}</p>
            {!hideJapanese && <p className="japanese">{sentence.japanese}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
