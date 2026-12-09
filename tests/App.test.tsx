import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { invoke } from "@tauri-apps/api/core";
import App from "@/App";
import { EMPTY, ENGLISH, SENTENCES, TRACKS } from "./fixtures";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  convertFileSrc: (path: string) => `asset://${path}`,
}));

const mockedInvoke = vi.mocked(invoke);

/** コマンドごとの結果を設定する (関数が例外を投げれば拒否). */
function mockBackend(overrides: Record<string, () => unknown> = {}): void {
  const results: Record<string, () => unknown> = {
    list_sentences: () => SENTENCES,
    list_tracks: () => TRACKS,
    list_english: () => ENGLISH,
    load_progress: () => EMPTY,
    save_progress: () => null,
    log_frontend_message: () => null,
    ...overrides,
  };
  mockedInvoke.mockImplementation(async (command: string) => {
    const handler = results[command];
    return handler ? handler() : null;
  });
}

describe("App", () => {
  beforeEach(() => vi.clearAllMocks());

  it("正常系: 最初は、再生の画面に最初の音声の例文を出すこと", async () => {
    mockBackend();
    render(<App />);
    expect(await screen.findByText("Take it easy.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "再生" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("正常系: 閲覧で「音声」を押すと、その音声の再生へ移ること", async () => {
    mockBackend();
    render(<App />);
    await userEvent.click(screen.getByRole("tab", { name: "閲覧" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "4 の音声を開く" }),
    );
    expect(screen.getByRole("tab", { name: "再生" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Natto smells awful.")).toBeInTheDocument();
  });

  it("正常系: 暗記テストの結果を保存すること", async () => {
    mockBackend();
    render(<App />);
    await userEvent.click(screen.getByRole("tab", { name: "暗記テスト" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "セクション 1 (1~2)" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "答えを見る" }));
    await userEvent.click(screen.getByRole("button", { name: "覚えていた" }));
    expect(mockedInvoke).toHaveBeenCalledWith("save_progress", {
      progress: { records: [{ no: 1, correct: 1, wrong: 0 }] },
    });
  });

  it("異常系: データを読めないと、エラーを出すこと", async () => {
    mockBackend({
      list_sentences: () => {
        throw "no sentences";
      },
    });
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("no sentences");
  });

  it("異常系: 記録を保存できないと、エラーを出すこと", async () => {
    mockBackend({
      save_progress: () => {
        throw "disk full";
      },
    });
    render(<App />);
    await userEvent.click(screen.getByRole("tab", { name: "暗記テスト" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "セクション 1 (1~2)" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "答えを見る" }));
    await userEvent.click(screen.getByRole("button", { name: "覚えていた" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "記録を保存できませんでした: disk full",
    );
  });
});
