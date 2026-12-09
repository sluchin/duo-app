import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Browse } from "@/features/browse/Browse";
import { ENGLISH, SENTENCES, TRACKS } from "../../fixtures";

vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (path: string) => `asset://${path}`,
}));

/** Browse を描画する. */
function renderBrowse(
  props: Partial<React.ComponentProps<typeof Browse>> = {},
): ReturnType<typeof render> {
  return render(
    <Browse
      sentences={SENTENCES}
      tracks={TRACKS}
      english={ENGLISH}
      onPlay={vi.fn()}
      {...props}
    />,
  );
}

describe("Browse", () => {
  it("正常系: 例文を件数つきで一覧にすること", () => {
    renderBrowse();
    expect(screen.getByText("4 件")).toBeInTheDocument();
    expect(screen.getByText("納豆は臭い。")).toBeInTheDocument();
  });

  it("正常系: 検索語で絞ること", async () => {
    renderBrowse();
    await userEvent.type(screen.getByLabelText("検索"), "natto");
    expect(screen.getByText("1 件")).toBeInTheDocument();
    expect(screen.queryByText("Take it easy.")).not.toBeInTheDocument();
  });

  it("正常系: セクションで絞ること", async () => {
    renderBrowse();
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "2");
    expect(screen.getByText("1 件")).toBeInTheDocument();
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "");
    expect(screen.getByText("4 件")).toBeInTheDocument();
  });

  it("境界: 範囲が次のセクションにまたがる音声は、両方のセクションに出すこと", async () => {
    renderBrowse({
      tracks: [
        { section: 1, start: 1, end: 2, path: "/a/1.ogg" },
        { section: 2, start: 2, end: 3, path: "/a/2.ogg" },
      ],
    });
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "2");
    expect(screen.getByText("2 件")).toBeInTheDocument();
  });

  it("境界: 音声の無い例文は、セクションを選ぶと出ないこと", async () => {
    renderBrowse({ tracks: TRACKS.slice(0, 1) });
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "1");
    expect(screen.getByText("2 件")).toBeInTheDocument();
  });

  it("正常系: 再生マークのボタンで、その例文の、英語だけの音声を鳴らすこと", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(
      screen.getByRole("button", { name: "3 の英語を再生" }),
    );
    expect(audio.getAttribute("src")).toBe("asset:///data/english/003.ogg");
    expect(audio.play).toHaveBeenCalled();
  });

  it("正常系: 「音声」で、例文の番号を渡すこと", async () => {
    const onPlay = vi.fn();
    renderBrowse({ onPlay });
    await userEvent.click(
      screen.getByRole("button", { name: "2 の音声を開く" }),
    );
    expect(onPlay).toHaveBeenCalledWith(2);
  });

  it("境界: 英語だけの音声が無い例文には、「再生」を出さないこと", () => {
    renderBrowse();
    expect(
      screen.queryByRole("button", { name: "2 の英語を再生" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "1 の英語を再生" }),
    ).toBeInTheDocument();
  });

  it("境界: 音声の無い例文には、「再生」も「音声」も出さないこと", () => {
    renderBrowse({ tracks: [], english: [] });
    expect(
      screen.queryByRole("button", { name: /再生|音声/ }),
    ).not.toBeInTheDocument();
  });
});
