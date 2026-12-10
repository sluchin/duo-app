import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import {
  audioUrl,
  listEnglish,
  listSentences,
  listTracks,
  listWords,
  loadProgress,
  logFrontendMessage,
  saveProgress,
} from "@/services/tauriApi";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  convertFileSrc: (path: string) => `asset://${path}`,
}));

const mockedInvoke = vi.mocked(invoke);

describe("tauriApi", () => {
  beforeEach(() => vi.clearAllMocks());

  it("正常系: 各コマンドを、対応する名前で呼ぶこと", async () => {
    mockedInvoke.mockResolvedValue([]);
    await listSentences();
    await listTracks();
    await listEnglish();
    await listWords();
    await loadProgress();
    await saveProgress({ records: [] });
    await logFrontendMessage([]);
    expect(mockedInvoke.mock.calls.map(([name]) => name)).toEqual([
      "list_sentences",
      "list_tracks",
      "list_english",
      "list_words",
      "load_progress",
      "save_progress",
      "log_frontend_message",
    ]);
    expect(mockedInvoke).toHaveBeenCalledWith("save_progress", {
      progress: { records: [] },
    });
  });

  it("正常系: 音声のパスを URL にすること。資源の URL (/audio/, /english/) は、そのまま", () => {
    expect(audioUrl("/a.ogg")).toBe("asset:///a.ogg");
    expect(audioUrl("/audio/01-1-2.m4a")).toBe("/audio/01-1-2.m4a");
    expect(audioUrl("/english/001.m4a")).toBe("/english/001.m4a");
  });

  describe("listTracks (モバイル向けの音声)", () => {
    const track = { section: 1, start: 1, end: 2, path: "/audio/01-1-2.m4a" };

    afterEach(() => vi.unstubAllGlobals());

    it("正常系: バックエンドが空なら、同梱した tracks.json を読むこと", async () => {
      mockedInvoke.mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [track],
      });
      vi.stubGlobal("fetch", fetchMock);
      expect(await listTracks()).toEqual([track]);
      expect(fetchMock).toHaveBeenCalledWith("/audio/tracks.json");
    });

    it("正常系: バックエンドが返せば、tracks.json は読まないこと", async () => {
      mockedInvoke.mockResolvedValue([track]);
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      expect(await listTracks()).toEqual([track]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("異常系: tracks.json が無い、または読めないときは、空", async () => {
      mockedInvoke.mockResolvedValue([]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
      expect(await listTracks()).toEqual([]);
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
      expect(await listTracks()).toEqual([]);
    });
  });

  describe("listEnglish (モバイル向けの、英語だけの音声)", () => {
    const clip = { no: 1, path: "/english/001.m4a" };

    afterEach(() => vi.unstubAllGlobals());

    it("正常系: バックエンドが空なら、同梱した clips.json を読むこと", async () => {
      mockedInvoke.mockResolvedValue([]);
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [clip],
      });
      vi.stubGlobal("fetch", fetchMock);
      expect(await listEnglish()).toEqual([clip]);
      expect(fetchMock).toHaveBeenCalledWith("/english/clips.json");
    });

    it("正常系: バックエンドが返せば、clips.json は読まないこと", async () => {
      mockedInvoke.mockResolvedValue([clip]);
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      expect(await listEnglish()).toEqual([clip]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("異常系: clips.json が無いときは、空", async () => {
      mockedInvoke.mockResolvedValue([]);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
      expect(await listEnglish()).toEqual([]);
    });
  });
});
