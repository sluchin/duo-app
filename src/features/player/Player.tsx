import { useEffect, useRef, useState, type ReactElement } from "react";
import { audioUrl, type Sentence, type Track } from "../../services/tauriApi";
import { sentencesOf } from "../../utils/duo";
import { isBoolean, isNumber, usePersistentState } from "../../utils/storage";

/** 再生の速さの選択肢. */
export const RATES = [0.75, 1, 1.25, 1.5];

/** {@link Player} のプロパティ. */
export interface PlayerProps {
  /** 例文の一覧. */
  sentences: Sentence[];
  /** 音声の一覧 (読む範囲の順). */
  tracks: Track[];
  /** 例文の英文を押したとき (例文の番号). 例文の詳細を開く. */
  onOpen: (no: number) => void;
}

/**
 * 音声を再生する画面.
 *
 * セクションを選んで, 再生, 一時停止, くり返し, 速さの変更ができる. セクションの音声 (ファイル) は, 続けて再生し, 終わると次のセクションへ進む.
 * 選んだセクションの例文を, 番号つきで下に出す (英文を押すと, 例文の詳細を開く. 再生中の音声が読む例文は, 目立たせる. 和訳は隠せる).
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Player({
  sentences,
  tracks,
  onOpen,
}: PlayerProps): ReactElement {
  // 選んだ音声, くり返し, 速さ, 和訳の表示は, 保存して, 開き直しても戻す.
  const [stored, setIndex] = usePersistentState("player.index", 0, isNumber);
  const [loop, setLoop] = usePersistentState("player.loop", false, isBoolean);
  const [rate, setRate] = usePersistentState(
    "player.rate",
    1,
    (value): value is number => RATES.includes(value as number),
  );
  const [hideJapanese, setHideJapanese] = usePersistentState(
    "player.hideJapanese",
    false,
    isBoolean,
  );
  // 音声の数が変わっても (保存した位置が、範囲の外でも) 動くようにする.
  const index = Math.min(Math.max(0, stored), Math.max(0, tracks.length - 1));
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
  const sections = [...new Set(tracks.map((t) => t.section))];
  const sectionIndex = sections.indexOf(track.section);
  // セクションの最初の音声の位置.
  const firstOf = (section: number): number =>
    tracks.findIndex((t) => t.section === section);
  const inSection = tracks.filter((t) => t.section === track.section);
  const shown = [
    ...new Map(
      inSection.flatMap((t) => sentencesOf(t, sentences)).map((x) => [x.no, x]),
    ).values(),
  ];
  const current = new Set(sentencesOf(track, sentences).map((x) => x.no));

  return (
    <section className="player">
      <div className="player-controls">
        <button
          type="button"
          disabled={sectionIndex === 0}
          onClick={() => setIndex(firstOf(sections[sectionIndex - 1]))}
        >
          前
        </button>
        <select
          aria-label="セクション"
          value={track.section}
          onChange={(event) => setIndex(firstOf(Number(event.target.value)))}
        >
          {sections.map((section) => (
            <option key={section} value={section}>
              セクション {section}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={sectionIndex === sections.length - 1}
          onClick={() => setIndex(firstOf(sections[sectionIndex + 1]))}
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
        {shown.map((sentence) => (
          <li
            key={sentence.no}
            aria-current={current.has(sentence.no) ? "true" : undefined}
          >
            <span className="no">{sentence.no}</span>
            <div>
              <p className="english">
                <button
                  type="button"
                  className="link"
                  onClick={() => onOpen(sentence.no)}
                >
                  {sentence.english}
                </button>
              </p>
              {!hideJapanese && <p className="japanese">{sentence.japanese}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
