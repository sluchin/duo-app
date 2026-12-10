import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Detail } from "@/features/detail/Detail";
import { ENGLISH, SENTENCES, WORDS } from "../../fixtures";

vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (path: string) => `asset://${path}`,
}));

/** Detail を描画する. */
function renderDetail(
  props: Partial<React.ComponentProps<typeof Detail>> = {},
): ReturnType<typeof render> {
  return render(
    <Detail
      sentence={SENTENCES[1]}
      words={WORDS[0].words}
      hasPrevious
      hasNext
      onBack={vi.fn()}
      onMove={vi.fn()}
      {...props}
    />,
  );
}

describe("Detail", () => {
  it("正常系: 単語を見出し語と意味で出し、熟語は中心の単語の下に入れること", () => {
    renderDetail();
    expect(screen.getByText("No.2")).toBeInTheDocument();
    expect(screen.getByText("Take it easy.")).toBeInTheDocument();
    expect(screen.getByText("気楽にいこう。")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "単語" })).toBeInTheDocument();
    // 例文にない中心の単語 (take) は、熟語に付けた意味と品詞で足す.
    const take = screen.getByText("take").closest("div") as HTMLElement;
    expect(within(take).getByText("動詞")).toBeInTheDocument();
    expect(within(take).getByText("取る")).toBeInTheDocument();
    expect(within(take).getByText("take it easy")).toBeInTheDocument();
    expect(within(take).getByText("気楽にやる")).toBeInTheDocument();
    // 例文にある単語 (easy) は、その単語の下に、熟語を入れる (大文字小文字は区別しない).
    const easy = screen.getByText("easy").closest("div") as HTMLElement;
    expect(within(easy).getByText("楽な")).toBeInTheDocument();
    expect(within(easy).getByText("easy does it")).toBeInTheDocument();
    // 品詞は、単語にだけ出す.
    expect(screen.getAllByText(/詞$/)).toHaveLength(2);
  });

  it("正常系: 中心の単語がない熟語は、「熟語」にまとめること", () => {
    renderDetail();
    expect(screen.getByRole("heading", { name: "熟語" })).toBeInTheDocument();
    expect(screen.getByText("so far")).toBeInTheDocument();
    expect(screen.getByText("今までのところ")).toBeInTheDocument();
  });

  it("正常系: 「戻る」と、前後の例文への移動を渡すこと", async () => {
    const onBack = vi.fn();
    const onMove = vi.fn();
    renderDetail({ onBack, onMove });
    await userEvent.click(screen.getByRole("button", { name: "戻る" }));
    expect(onBack).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "前の例文" }));
    await userEvent.click(screen.getByRole("button", { name: "次の例文" }));
    expect(onMove.mock.calls).toEqual([[-1], [1]]);
  });

  it("境界: 端の例文では、前と次を押せないこと", () => {
    renderDetail({ hasPrevious: false, hasNext: false });
    expect(screen.getByRole("button", { name: "前の例文" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "次の例文" })).toBeDisabled();
  });

  it("境界: 単語だけのときは「熟語」を出さず、無いときは案内を出すこと", () => {
    const { unmount } = renderDetail({ words: [WORDS[0].words[1]] });
    expect(screen.getByRole("heading", { name: "単語" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "熟語" }),
    ).not.toBeInTheDocument();
    unmount();
    renderDetail({ words: [] });
    expect(screen.getByText("単語の情報はありません。")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "単語" }),
    ).not.toBeInTheDocument();
  });

  it("境界: 熟語だけで、中心の単語がないときは、「単語」を出さないこと", () => {
    renderDetail({ words: [WORDS[0].words[2]] });
    expect(
      screen.queryByRole("heading", { name: "単語" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "熟語" })).toBeInTheDocument();
  });

  it("正常系: 英語だけの音声があれば、再生のボタンで、その音声を鳴らすこと", async () => {
    const { container } = renderDetail({ clip: ENGLISH[0] });
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByRole("button", { name: "英語を再生" }));
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
    expect(audio.play).toHaveBeenCalled();
  });

  it("境界: 英語だけの音声が無ければ、再生のボタンを出さないこと", () => {
    renderDetail();
    expect(
      screen.queryByRole("button", { name: "英語を再生" }),
    ).not.toBeInTheDocument();
  });
});
