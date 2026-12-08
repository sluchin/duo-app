import type { Progress, Sentence, Track } from "../services/tauriApi";

/** 暗記テストの 1 回の範囲 (最初の番号, 最後の番号). */
export interface Range {
  /** 最初の例文の番号. */
  from: number;
  /** 最後の例文の番号. */
  to: number;
}

/** 例文の総数. */
export const TOTAL = 560;
/** 範囲の選択肢の幅 (DUO 3.0 の、80 文ずつの区切り). */
export const RANGE_SIZE = 80;

/**
 * 例文を読む音声を探します.
 *
 * @param no - 例文の番号.
 * @param tracks - 音声の一覧.
 * @returns 範囲に `no` を含む音声. 無ければ `undefined`.
 */
export function trackFor(no: number, tracks: Track[]): Track | undefined {
  return tracks.find((track) => track.start <= no && no <= track.end);
}

/**
 * 音声が読む例文を取り出します.
 *
 * @param track - 音声.
 * @param sentences - 例文の一覧.
 * @returns 音声の範囲にある例文.
 */
export function sentencesOf(track: Track, sentences: Sentence[]): Sentence[] {
  return sentences.filter(
    (sentence) => track.start <= sentence.no && sentence.no <= track.end,
  );
}

/**
 * 英文と和訳から, 検索語を含む例文に絞ります.
 *
 * 大文字と小文字は区別しない. 検索語が空なら, すべてを返す. 数字だけなら, 番号も照合する.
 *
 * @param sentences - 例文の一覧.
 * @param query - 検索語.
 * @returns 絞った例文.
 */
export function filterSentences(
  sentences: Sentence[],
  query: string,
): Sentence[] {
  const word = query.trim().toLowerCase();
  if (word === "") {
    return sentences;
  }
  return sentences.filter(
    (sentence) =>
      sentence.english.toLowerCase().includes(word) ||
      sentence.japanese.toLowerCase().includes(word) ||
      String(sentence.no) === word,
  );
}

/**
 * 80 文ずつの範囲の一覧を作ります (`1~80`, `81~160`, ...).
 *
 * @param total - 例文の総数.
 * @returns 範囲の一覧.
 */
export function ranges(total: number = TOTAL): Range[] {
  const result: Range[] = [];
  for (let from = 1; from <= total; from += RANGE_SIZE) {
    result.push({ from, to: Math.min(from + RANGE_SIZE - 1, total) });
  }
  return result;
}

/**
 * 範囲の例文を, 覚えていない順に並べて, 出題の順にします.
 *
 * 「覚えた回数 - 覚えていなかった回数」が小さい (記録の無い例文は 0) ものを先にして, 同じなら番号の順にする.
 *
 * @param sentences - 例文の一覧.
 * @param range - 範囲.
 * @param progress - 暗記テストの記録.
 * @returns 出題の順の例文.
 */
export function buildQuestions(
  sentences: Sentence[],
  range: Range,
  progress: Progress,
): Sentence[] {
  const score = new Map(
    progress.records.map((record) => [
      record.no,
      record.correct - record.wrong,
    ]),
  );
  return sentences
    .filter((sentence) => range.from <= sentence.no && sentence.no <= range.to)
    .sort(
      (a, b) => (score.get(a.no) ?? 0) - (score.get(b.no) ?? 0) || a.no - b.no,
    );
}

/**
 * 1 つの例文の結果を, 記録に足します.
 *
 * @param progress - もとの記録 (書き換えない).
 * @param no - 例文の番号.
 * @param correct - 覚えていたか.
 * @returns 新しい記録 (番号の昇順).
 */
export function recordResult(
  progress: Progress,
  no: number,
  correct: boolean,
): Progress {
  const current = progress.records.find((record) => record.no === no) ?? {
    no,
    correct: 0,
    wrong: 0,
  };
  const updated = {
    ...current,
    correct: current.correct + (correct ? 1 : 0),
    wrong: current.wrong + (correct ? 0 : 1),
  };
  const others = progress.records.filter((record) => record.no !== no);
  return { records: [...others, updated].sort((a, b) => a.no - b.no) };
}
