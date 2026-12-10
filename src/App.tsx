import { useEffect, useState, type ReactElement } from "react";
import log from "loglevel";
import { Browse } from "./features/browse/Browse";
import { Detail } from "./features/detail/Detail";
import { Player } from "./features/player/Player";
import { Quiz } from "./features/quiz/Quiz";
import { usePersistentState } from "./utils/storage";
import { installLogForwarding } from "./services/logForwarder";
import {
  listEnglish,
  listSentences,
  listTracks,
  listWords,
  loadProgress,
  saveProgress,
  type EnglishClip,
  type Progress,
  type Sentence,
  type SentenceWords,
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
  // 開いているタブは, 保存して, 開き直しても戻す.
  const [tab, setTab] = usePersistentState<Tab>(
    "tab",
    "player",
    (value): value is Tab => TABS.some(({ id }) => id === value),
  );
  const [sentences, setSentences] = useState<Sentence[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [english, setEnglish] = useState<EnglishClip[]>([]);
  const [words, setWords] = useState<SentenceWords[]>([]);
  // 詳細を開いている例文の番号 (開いていなければ null). 保存して, 開き直しても戻す.
  const [detail, setDetail] = usePersistentState<number | null>(
    "detail",
    null,
    (value): value is number | null =>
      value === null || typeof value === "number",
  );
  const [progress, setProgress] = useState<Progress>({ records: [] });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      listSentences(),
      listTracks(),
      listEnglish(),
      listWords(),
      loadProgress(),
    ])
      .then(
        ([
          loadedSentences,
          loadedTracks,
          loadedEnglish,
          loadedWords,
          loadedProgress,
        ]) => {
          setSentences(loadedSentences);
          setTracks(loadedTracks);
          setEnglish(loadedEnglish);
          setWords(loadedWords);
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

  // 詳細を開いている例文 (データを読み込む前や, 無い番号のときは, 開かない).
  const opened = sentences.findIndex((sentence) => sentence.no === detail);
  const openedWords = words.find((entry) => entry.no === detail)?.words ?? [];

  return (
    <main className="app">
      <nav role="tablist">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={opened < 0 && tab === id}
            onClick={() => {
              // 詳細を開いているときは、閉じて、選んだタブを開く.
              setDetail(null);
              setTab(id);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {error !== null && <p role="alert">{error}</p>}
      {/* 閉じたタブも作ったままにして, 画面の状態 (選択, 入力, 再生) を保つ. */}
      {opened >= 0 && (
        <Detail
          sentence={sentences[opened]}
          key={detail}
          words={openedWords}
          clip={english.find((clip) => clip.no === detail)}
          hasPrevious={opened > 0}
          hasNext={opened < sentences.length - 1}
          onBack={() => setDetail(null)}
          onMove={(step) => setDetail(sentences[opened + step].no)}
        />
      )}
      <div role="tabpanel" hidden={opened >= 0 || tab !== "player"}>
        <Player sentences={sentences} tracks={tracks} onOpen={setDetail} />
      </div>
      <div role="tabpanel" hidden={opened >= 0 || tab !== "browse"}>
        <Browse sentences={sentences} tracks={tracks} english={english} />
      </div>
      <div role="tabpanel" hidden={opened >= 0 || tab !== "quiz"}>
        <Quiz
          sentences={sentences}
          tracks={tracks}
          progress={progress}
          onProgress={changeProgress}
        />
      </div>
    </main>
  );
}
