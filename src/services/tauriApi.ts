import { convertFileSrc } from "@tauri-apps/api/core";
import { commands } from "../bindings";
import type { FrontendLogEntry, Progress, Sentence, Track } from "../bindings";

export { commands };
export type {
  FrontendLogEntry,
  LogLevel,
  Progress,
  Sentence,
  Track,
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
 * 同梱した音声の一覧を取得します.
 *
 * @returns 読む範囲の順の音声 (同梱していなければ空).
 */
export async function listTracks(): Promise<Track[]> {
  const tracks = await commands.listTracks();
  return tracks.length > 0 ? tracks : fetchBundledTracks();
}

/** フロントエンドの資源に同梱した音声の一覧 (Android と iOS 向けのビルドが作る). */
const BUNDLED_TRACKS_URL = "/audio/tracks.json";

/**
 * フロントエンドの資源 (`audio/tracks.json`) から、音声の一覧を読みます.
 *
 * @returns 音声の一覧. 同梱していない (または読めない) ときは空.
 */
async function fetchBundledTracks(): Promise<Track[]> {
  try {
    const response = await fetch(BUNDLED_TRACKS_URL);
    return response.ok ? ((await response.json()) as Track[]) : [];
  } catch {
    return [];
  }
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
 * 音声のファイルのパス (デスクトップ) か、フロントエンドの資源の URL (`/audio/...`) を, `<audio>` の `src` に使える URL にします.
 *
 * @param path - 音声ファイルの絶対パス.
 * @returns URL.
 */
export function audioUrl(path: string): string {
  // フロントエンドの資源 (`/audio/...`) は、そのまま URL になる.
  return path.startsWith("/audio/") ? path : convertFileSrc(path);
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
