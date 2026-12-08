import { describe, expect, it } from "vitest";
import {
  buildQuestions,
  filterSentences,
  ranges,
  recordResult,
  sentencesOf,
  trackFor,
} from "@/utils/duo";
import { EMPTY, SENTENCES, TRACKS } from "../fixtures";

describe("trackFor / sentencesOf", () => {
  it("正常系: 番号を含む範囲の音声を返すこと", () => {
    expect(trackFor(2, TRACKS)).toBe(TRACKS[0]);
    expect(trackFor(3, TRACKS)).toBe(TRACKS[1]);
  });

  it("境界: 範囲に無い番号は undefined", () => {
    expect(trackFor(99, TRACKS)).toBeUndefined();
  });

  it("正常系: 音声が読む例文を取り出すこと", () => {
    expect(sentencesOf(TRACKS[0], SENTENCES).map((s) => s.no)).toEqual([1, 2]);
  });
});

describe("filterSentences", () => {
  it("正常系: 英文、和訳、番号で絞ること (大文字小文字は区別しない)", () => {
    expect(filterSentences(SENTENCES, "NATTO")).toHaveLength(1);
    expect(filterSentences(SENTENCES, "気楽")[0].no).toBe(2);
    expect(filterSentences(SENTENCES, "3")[0].no).toBe(3);
  });

  it("境界: 空の検索語は、すべてを返すこと", () => {
    expect(filterSentences(SENTENCES, "  ")).toBe(SENTENCES);
  });

  it("異常系: 合うものが無ければ空", () => {
    expect(filterSentences(SENTENCES, "zzz")).toEqual([]);
  });
});

describe("ranges", () => {
  it("正常系: 80 文ずつの範囲を作ること", () => {
    const result = ranges();
    expect(result).toHaveLength(7);
    expect(result[0]).toEqual({ from: 1, to: 80 });
    expect(result[6]).toEqual({ from: 481, to: 560 });
  });

  it("境界: 端数の範囲は、総数で止まること", () => {
    expect(ranges(100)).toEqual([
      { from: 1, to: 80 },
      { from: 81, to: 100 },
    ]);
  });
});

describe("buildQuestions", () => {
  it("正常系: 範囲の例文を、覚えていない順 (同じなら番号順) に並べること", () => {
    const progress = {
      records: [
        { no: 1, correct: 3, wrong: 0 },
        { no: 3, correct: 0, wrong: 2 },
      ],
    };
    const questions = buildQuestions(SENTENCES, { from: 1, to: 3 }, progress);
    expect(questions.map((s) => s.no)).toEqual([3, 2, 1]);
  });

  it("境界: 範囲の外の例文は、出さないこと", () => {
    expect(buildQuestions(SENTENCES, { from: 4, to: 9 }, EMPTY)).toHaveLength(
      1,
    );
  });
});

describe("recordResult", () => {
  it("正常系: 新しい例文を足し、既にある例文の回数を増やすこと", () => {
    const first = recordResult(EMPTY, 5, true);
    expect(first.records).toEqual([{ no: 5, correct: 1, wrong: 0 }]);
    const second = recordResult(first, 5, false);
    expect(second.records).toEqual([{ no: 5, correct: 1, wrong: 1 }]);
    const third = recordResult(second, 2, false);
    expect(third.records.map((r) => r.no)).toEqual([2, 5]);
    expect(EMPTY.records).toEqual([]);
  });
});
