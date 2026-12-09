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
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[0].path}`);
    expect(screen.getByText("Take it easy.")).toBeInTheDocument();
    expect(screen.queryByText("納豆は臭い。")).not.toBeInTheDocument();
  });

  it("正常系: 前と次の音声へ移り、端では押せないこと", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    expect(screen.getByRole("button", { name: "前" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "次" }));
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "次" }));
    expect(screen.getByRole("button", { name: "次" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "前" }));
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
  });

  it("正常系: 一覧からセクションを選べること", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    expect(
      screen.getByRole("option", { name: "セクション 1" }),
    ).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "2");
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
  });

  it("正常系: セクションの全部の例文を出し、再生中の音声の例文を目立たせること", () => {
    const tracks = [
      { section: 1, start: 1, end: 2, path: "/a/1.ogg" },
      { section: 1, start: 3, end: 3, path: "/a/2.ogg" },
      { section: 2, start: 4, end: 4, path: "/a/3.ogg" },
    ];
    render(<Player sentences={SENTENCES} tracks={tracks} onOpen={vi.fn()} />);
    expect(screen.getByText("Equality is guaranteed.")).toBeInTheDocument();
    expect(screen.queryByText("Natto smells awful.")).not.toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([
      "true",
      "true",
      null,
    ]);
    // 同じセクションの、次の音声へ進む. 同じ例文の一覧のまま、目立たせる例文が替わる.
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe("asset:///a/2.ogg");
    expect(
      screen
        .getAllByRole("listitem")
        .map((item) => item.getAttribute("aria-current")),
    ).toEqual([null, null, "true"]);
  });

  it("正常系: くり返しと速さと和訳を切り替えられること", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    await userEvent.click(screen.getByLabelText("くり返す"));
    expect(audio().loop).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText("速さ"), "1.5");
    expect(audio().playbackRate).toBe(1.5);
    await userEvent.click(screen.getByLabelText("和訳を隠す"));
    expect(screen.queryByText("気楽にいこう。")).not.toBeInTheDocument();
  });

  it("正常系: 音声が終わると、次の音声へ進んで続けて再生すること", () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[1].path}`);
    expect(audio().autoplay).toBe(true);
  });

  it("境界: くり返し中と最後の音声では、終わっても進まないこと", async () => {
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    await userEvent.click(screen.getByLabelText("くり返す"));
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[0].path}`);
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "3");
    fireEvent.ended(audio());
    expect(audio().getAttribute("src")).toBe(`asset://${TRACKS[2].path}`);
  });

  it("異常系: 音声が無いときは、取り込みの案内を出すこと", () => {
    render(<Player sentences={SENTENCES} tracks={[]} onOpen={vi.fn()} />);
    expect(screen.getByText(/音声が入っていません/)).toBeInTheDocument();
  });

  it("正常系: 選んだセクションと、くり返しと、速さと、和訳の表示を保存して、開き直すと戻ること", async () => {
    const first = render(
      <Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />,
    );
    await userEvent.selectOptions(screen.getByLabelText("セクション"), "2");
    await userEvent.click(screen.getByLabelText("くり返す"));
    await userEvent.selectOptions(screen.getByLabelText("速さ"), "1.25");
    await userEvent.click(screen.getByLabelText("和訳を隠す"));
    first.unmount();
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    expect(screen.getByLabelText("セクション")).toHaveValue("2");
    expect(audio().loop).toBe(true);
    expect(audio().playbackRate).toBe(1.25);
    expect(screen.getByLabelText("和訳を隠す")).toBeChecked();
  });

  it("境界: 保存した位置が音声の数を超えるときは、最後の音声を開くこと。速さが知らない値なら、1 倍", () => {
    localStorage.setItem("duo-app:player.index", "99");
    localStorage.setItem("duo-app:player.rate", "9");
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={vi.fn()} />);
    expect(screen.getByText("Natto smells awful.")).toBeInTheDocument();
    expect(audio().playbackRate).toBe(1);
  });

  it("正常系: 例文に番号を出し、英文を押すと、その番号で詳細を開くこと", async () => {
    const onOpen = vi.fn();
    render(<Player sentences={SENTENCES} tracks={TRACKS} onOpen={onOpen} />);
    expect(screen.getAllByText(/^[12]$/)).toHaveLength(2);
    await userEvent.click(
      screen.getByRole("button", { name: "Take it easy." }),
    );
    expect(onOpen).toHaveBeenCalledWith(2);
  });
});
