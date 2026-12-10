import { convertFileSrc } from "@tauri-apps/api/core";
import { commands } from "../bindings";
import type {
  EnglishClip,
  FrontendLogEntry,
  Progress,
  Sentence,
  SentenceWords,
  Track,
} from "../bindings";

export { commands };
export type {
  EnglishClip,
  FrontendLogEntry,
  LogLevel,
  Progress,
  Sentence,
  SentenceWords,
  Track,
  Word,
} from "../bindings";

/**
 * 例文の一覧を取得します.
 *
 * @returns 番号の昇順の例文. 失敗した場合は, エラーの文字列で拒否する.
 */
export function listSentences(): Promise<Sentence[]> {
  return commands.listSentences();
}

/**
 * 例文ごとの, 単語と熟語を取得します.
 *
 * @returns 番号の昇順の一覧. 失敗した場合は, エラーの文字列で拒否する.
 */
export function listWords(): Promise<SentenceWords[]> {
  return commands.listWords();
}

/** フロントエンドの資源に同梱した音声の一覧 (Android と iOS 向けのビルドが作る). */
const BUNDLED_TRACKS_URL = "/audio/tracks.json";
/** フロントエンドの資源に同梱した、英語だけの音声の一覧 (Android と iOS 向けのビルドが作る). */
const BUNDLED_ENGLISH_URL = "/english/clips.json";

/**
 * フロントエンドの資源から、音声の一覧 (JSON) を読みます.
 *
 * @param url - 一覧の URL.
 * @returns 音声の一覧. 同梱していない (または読めない) ときは空.
 */
async function fetchBundled<T>(url: string): Promise<T[]> {
  try {
    const response = await fetch(url);
    return response.ok ? ((await response.json()) as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * 同梱した音声の一覧を取得します.
 *
 * @returns 読む範囲の順の音声 (同梱していなければ空).
 */
export async function listTracks(): Promise<Track[]> {
  const tracks = await commands.listTracks();
  return tracks.length > 0 ? tracks : fetchBundled<Track>(BUNDLED_TRACKS_URL);
}

/**
 * 例文ごとの、英語だけの音声の一覧を取得します.
 *
 * @returns 番号の昇順の音声 (同梱していなければ空).
 */
export async function listEnglish(): Promise<EnglishClip[]> {
  const clips = await commands.listEnglish();
  return clips.length > 0
    ? clips
    : fetchBundled<EnglishClip>(BUNDLED_ENGLISH_URL);
}

/**
 * 暗記テストの記録を取得します.
 *
 * @returns 記録. まだ無ければ, 空の記録.
 */
export function loadProgress(): Promise<Progress> {
  return commands.loadProgress();
}

/**
 * 暗記テストの記録を保存します.
 *
 * @param progress - 保存する記録.
 * @returns 完了したら解決する Promise.
 */
export async function saveProgress(progress: Progress): Promise<void> {
  await commands.saveProgress(progress);
}

/**
 * 音声のファイルのパス (デスクトップ) か、フロントエンドの資源の URL (`/audio/...`, `/english/...`) を, `<audio>` の `src` に使える URL にします.
 *
 * @param path - 音声ファイルの絶対パス.
 * @returns URL.
 */
export function audioUrl(path: string): string {
  // フロントエンドの資源 (`/audio/...`, `/english/...`) は、そのまま URL になる.
  return path.startsWith("/audio/") || path.startsWith("/english/")
    ? path
    : convertFileSrc(path);
}

/**
 * フロントエンドのログメッセージを, バックエンドのログ (標準エラー出力とログファイル) へ転送します.
 *
 * @param entries - ログ (古い順). まとめて 1 回で送る.
 * @returns 完了したら解決する Promise. 失敗した場合は, エラーの文字列で拒否する.
 */
export function logFrontendMessage(entries: FrontendLogEntry[]): Promise<void> {
  return commands.logFrontendMessage(entries);
}
