import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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

  it("境界: 英語だけの音声が無い例文には、「再生」を出さないこと", () => {
    renderBrowse();
    expect(
      screen.queryByRole("button", { name: "2 の英語を再生" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "1 の英語を再生" }),
    ).toBeInTheDocument();
  });

  it("境界: 英語だけの音声が無いときは、再生のボタンを出さないこと", () => {
    renderBrowse({ tracks: [], english: [] });
    expect(
      screen.queryByRole("button", { name: /再生/ }),
    ).not.toBeInTheDocument();
  });

  it("正常系: 「連続」にチェックを入れると、押した例文から、次の英語だけの音声へ続けて鳴らすこと", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByLabelText("連続"));
    await userEvent.click(
      screen.getByRole("button", { name: "1 の英語を再生" }),
    );
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
    // 例文 2 には英語だけの音声が無いので、飛ばして 3 へ進む.
    fireEvent.ended(audio);
    expect(audio.getAttribute("src")).toBe("asset:///data/english/003.ogg");
    expect(
      screen.getByRole("button", { name: "3 の英語を止める" }),
    ).toBeInTheDocument();
    // 最後まで鳴らすと、止まる.
    fireEvent.ended(audio);
    expect(
      screen.queryByRole("button", { name: /止める/ }),
    ).not.toBeInTheDocument();
  });

  it("正常系: 「連続」でなければ、1 つだけ鳴らし、鳴らしている例文のボタンで止められること", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(
      screen.getByRole("button", { name: "1 の英語を再生" }),
    );
    fireEvent.ended(audio);
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
    expect(
      screen.queryByRole("button", { name: /止める/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "3 の英語を再生" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "3 の英語を止める" }),
    );
    expect(audio.pause).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "3 の英語を再生" }),
    ).toBeInTheDocument();
  });

  it("境界: 鳴らしている例文が、絞り込みで消えたら、終わっても続けないこと", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByLabelText("連続"));
    await userEvent.click(
      screen.getByRole("button", { name: "1 の英語を再生" }),
    );
    await userEvent.type(screen.getByLabelText("検索"), "equality");
    fireEvent.ended(audio);
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
  });

  it("正常系: 「くり返す」にチェックを入れると、鳴らし終えた例文を、もう一度鳴らすこと", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.click(
      screen.getByRole("button", { name: "3 の英語を再生" }),
    );
    fireEvent.ended(audio);
    expect(audio.getAttribute("src")).toBe("asset:///data/english/003.ogg");
    expect(
      screen.getByRole("button", { name: "3 の英語を止める" }),
    ).toBeInTheDocument();
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("正常系: 「連続」と「くり返す」では、最後の例文のあとで、最初の例文から鳴らし直すこと", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByLabelText("連続"));
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.click(
      screen.getByRole("button", { name: "3 の英語を再生" }),
    );
    fireEvent.ended(audio);
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
  });

  it("境界: 「くり返す」でも、鳴らしている例文が絞り込みで消えたら、鳴らし直さないこと", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.click(
      screen.getByRole("button", { name: "3 の英語を再生" }),
    );
    await userEvent.type(screen.getByLabelText("検索"), "Take");
    fireEvent.ended(audio);
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", { name: /止める/ }),
    ).not.toBeInTheDocument();
  });

  it("正常系: 速さを変えると、鳴らす音声に当てること。次に鳴らす音声にも当てること", async () => {
    const { container } = renderBrowse();
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.selectOptions(screen.getByLabelText("速さ"), "1.5");
    expect(audio.playbackRate).toBe(1.5);
    audio.playbackRate = 1;
    await userEvent.click(
      screen.getByRole("button", { name: "1 の英語を再生" }),
    );
    expect(audio.playbackRate).toBe(1.5);
  });

  it("正常系: 検索語と、セクションと、「連続」を保存して、開き直すと戻ること", async () => {
    const first = renderBrowse();
    await userEvent.type(screen.getByLabelText("検索"), "natto");
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "3");
    await userEvent.click(screen.getByLabelText("連続"));
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.selectOptions(screen.getByLabelText("速さ"), "0.75");
    first.unmount();
    renderBrowse();
    expect(screen.getByLabelText("検索")).toHaveValue("natto");
    expect(screen.getByLabelText("セクション")).toHaveValue("3");
    expect(screen.getByLabelText("連続")).toBeChecked();
    expect(screen.getByLabelText("くり返す")).toBeChecked();
    expect(screen.getByLabelText("速さ")).toHaveValue("0.75");
  });
});
