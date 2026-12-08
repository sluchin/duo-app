import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Browse } from "@/features/browse/Browse";
import { SENTENCES, TRACKS } from "../../fixtures";

describe("Browse", () => {
  it("正常系: 例文を件数つきで一覧にすること", () => {
    render(<Browse sentences={SENTENCES} tracks={TRACKS} onPlay={vi.fn()} />);
    expect(screen.getByText("4 件")).toBeInTheDocument();
    expect(screen.getByText("納豆は臭い。")).toBeInTheDocument();
  });

  it("正常系: 検索語で絞ること", async () => {
    render(<Browse sentences={SENTENCES} tracks={TRACKS} onPlay={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("検索"), "natto");
    expect(screen.getByText("1 件")).toBeInTheDocument();
    expect(screen.queryByText("Take it easy.")).not.toBeInTheDocument();
  });

  it("正常系: 「再生」で、例文の番号を渡すこと", async () => {
    const onPlay = vi.fn();
    render(<Browse sentences={SENTENCES} tracks={TRACKS} onPlay={onPlay} />);
    await userEvent.click(screen.getByRole("button", { name: "2 を再生" }));
    expect(onPlay).toHaveBeenCalledWith(2);
  });

  it("境界: 音声の無い例文には、「再生」を出さないこと", () => {
    render(<Browse sentences={SENTENCES} tracks={[]} onPlay={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: /再生/ }),
    ).not.toBeInTheDocument();
  });
});
