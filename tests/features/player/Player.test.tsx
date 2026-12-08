import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Player } from "@/features/player/Player";
import { SENTENCES, TRACKS } from "../../fixtures";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  convertFileSrc: (path: string) => `asset://${path}`,
}));

function audio(): HTMLAudioElement {
  return document.querySelector("audio") as HTMLAudioElement;
}

describe("Player", () => {
  beforeEach(() => vi.clearAllMocks());

  it("正常系: 最初の音声と、その例文を出すこと", () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} />);
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[0].path}`);
    expect(screen.getByText("Take it easy.")).toBeInTheDocument();
    expect(screen.queryByText("納豆は臭い。")).not.toBeInTheDocument();
  });

  it("正常系: 前と次の音声へ移り、端では押せないこと", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} />);
    expect(screen.getByRole("button", { name: "前" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "次" }));
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "次" }));
    expect(screen.getByRole("button", { name: "次" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "前" }));
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
  });

  it("正常系: 一覧から音声を選べること。ラベルは、1 文なら番号だけ", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} />);
    expect(
      screen.getByRole("option", { name: "01 - 1~2" }),
    ).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("音声"), "02 - 3");
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
  });

  it("正常系: 最初に選ぶ位置を指定できること", () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} initialIndex={2} />);
    expect(screen.getByText("Natto smells awful.")).toBeInTheDocument();
  });

  it("正常系: くり返しと速さと和訳を切り替えられること", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} />);
    await userEvent.click(screen.getByLabelText("くり返す"));
    expect(audio().loop).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText("速さ"), "1.5");
    expect(audio().playbackRate).toBe(1.5);
    await userEvent.click(screen.getByLabelText("和訳を隠す"));
    expect(screen.queryByText("気楽にいこう。")).not.toBeInTheDocument();
  });

  it("正常系: 音声が終わると、次の音声へ進んで続けて再生すること", () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} />);
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[1].path}`);
    expect(audio().autoplay).toBe(true);
  });

  it("境界: くり返し中と最後の音声では、終わっても進まないこと", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} />);
    await userEvent.click(screen.getByLabelText("くり返す"));
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[0].path}`);
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.selectOptions(screen.getByLabelText("音声"), "03 - 4");
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[2].path}`);
  });

  it("異常系: 音声が無いときは、取り込みの案内を出すこと", () => {
    render(<Player sentences={SENTENCES} tracks={[]} />);
    expect(screen.getByText(/音声が入っていません/)).toBeInTheDocument();
  });
});
