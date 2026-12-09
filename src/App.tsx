import { useEffect, useState, type ReactElement } from "react";
import log from "loglevel";
import { Browse } from "./features/browse/Browse";
import { Player } from "./features/player/Player";
import { Quiz } from "./features/quiz/Quiz";
import { installLogForwarding } from "./services/logForwarder";
import {
  listEnglish,
  listSentences,
  listTracks,
  loadProgress,
  saveProgress,
  type EnglishClip,
  type Progress,
  type Sentence,
  type Track,
} from "./services/tauriApi";

installLogForwarding();

const logger = log.getLogger("app");

/** 画面 (タブ). */
type Tab = "player" | "browse" | "quiz";

/** タブの名前. */
const TABS: { id: Tab; label: string }[] = [
  { id: "player", label: "再生" },
  { id: "browse", label: "閲覧" },
  { id: "quiz", label: "暗記テスト" },
];

/**
 * DUO 3.0 のアプリの画面. 音声の再生, 例文の閲覧, 暗記テストを, タブで切り替える.
 *
 * @returns 画面.
 */
export default function App(): ReactElement {
  const [tab, setTab] = useState<Tab>("player");
  const [sentences, setSentences] = useState<Sentence[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [english, setEnglish] = useState<EnglishClip[]>([]);
  const [progress, setProgress] = useState<Progress>({ records: [] });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listSentences(), listTracks(), listEnglish(), loadProgress()])
      .then(
        ([loadedSentences, loadedTracks, loadedEnglish, loadedProgress]) => {
          setSentences(loadedSentences);
          setTracks(loadedTracks);
          setEnglish(loadedEnglish);
          setProgress(loadedProgress);
        },
      )
      .catch((e: unknown) => {
        logger.error("load failed", e);
        setError(String(e));
      });
  }, []);

  const changeProgress = (next: Progress): void => {
    setProgress(next);
    saveProgress(next).catch((e: unknown) => {
      logger.error("save_progress failed", e);
      setError(`記録を保存できませんでした: ${String(e)}`);
    });
  };

  return (
    <main className="app">
      <nav role="tablist">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {error !== null && <p role="alert">{error}</p>}
      {tab === "player" && <Player sentences={sentences} tracks={tracks} />}
      {tab === "browse" && (
        <Browse sentences={sentences} tracks={tracks} english={english} />
      )}
      {tab === "quiz" && (
        <Quiz
          sentences={sentences}
          tracks={tracks}
          progress={progress}
          onProgress={changeProgress}
        />
      )}
    </main>
  );
}
