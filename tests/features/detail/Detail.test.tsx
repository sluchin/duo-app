import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Detail } from "@/features/detail/Detail";
import { ENGLISH, SENTENCES, WORDS } from "../../fixtures";

vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (path: string) => `asset://${path}`,
}));

/** 読み上げた文字と言語 (順に). */
let speechLog: { text: string; lang: string }[] = [];
/** 読み上げている発話 (終わらせるために持つ). */
let speaking: SpeechSynthesisUtterance | null = null;

/** 読み上げを、終わらせる. */
function finishSpeech(): void {
  speaking?.onend?.(new Event("end") as SpeechSynthesisEvent);
}

/** 読み上げを、失敗させる. */
function failSpeech(): void {
  speaking?.onerror?.(new Event("error") as SpeechSynthesisErrorEvent);
}

beforeEach(() => {
  speechLog = [];
  speaking = null;
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      text: string;
      lang = "";
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    },
  );
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      speak: vi.fn((utterance: SpeechSynthesisUtterance) => {
        speaking = utterance;
        speechLog.push({ text: utterance.text, lang: utterance.lang });
      }),
      cancel: vi.fn(),
    },
  });
});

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
    // 単語の一覧に、「単語」の見出しは付けない.
    expect(
      screen.queryByRole("heading", { name: "単語" }),
    ).not.toBeInTheDocument();
    // 例文にない中心の単語 (take) は、熟語に付けた意味と品詞で足す.
    const take = screen.getByText("take").closest("div") as HTMLElement;
    expect(within(take).getByLabelText("動詞")).toHaveTextContent("動");
    expect(within(take).getByText("取る")).toBeInTheDocument();
    // 発音記号は、単語の見出し語の横に出す (熟語には出さない).
    expect(within(take).getByText("/teɪk/")).toBeInTheDocument();
    expect(within(take).getByText("take it easy")).toBeInTheDocument();
    expect(within(take).getByText("気楽にやる")).toBeInTheDocument();
    // 例文にある単語 (easy) は、その単語の下に、熟語を入れる (大文字小文字は区別しない).
    const easy = screen.getByText("easy").closest("div") as HTMLElement;
    expect(within(easy).getByText("楽な")).toBeInTheDocument();
    expect(within(easy).getByText("/ˈizi/")).toBeInTheDocument();
    expect(within(easy).getByText("easy does it")).toBeInTheDocument();
    // 品詞は、一文字で、単語にだけ出す.
    expect(screen.getAllByLabelText(/詞$/)).toHaveLength(2);
    expect(within(easy).getByTitle("形容詞")).toHaveTextContent("形");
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
    expect(screen.getByText("楽な")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "熟語" }),
    ).not.toBeInTheDocument();
    unmount();
    renderDetail({ words: [] });
    expect(screen.getByText("単語の情報はありません。")).toBeInTheDocument();
  });

  it("境界: 熟語だけで、中心の単語がないときは、「単語」を出さないこと", () => {
    renderDetail({ words: [WORDS[0].words[2]] });
    expect(screen.queryByRole("definition")).not.toBeNull();
    expect(screen.getByRole("heading", { name: "熟語" })).toBeInTheDocument();
  });

  it("正常系: 英語だけの音声があれば、再生のボタンで、その音声だけを鳴らし、もう一度押すと止めること", async () => {
    const { container } = renderDetail({ clip: ENGLISH[0] });
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByRole("button", { name: "英語を再生" }));
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
    expect(audio.play).toHaveBeenCalled();
    expect(speechLog).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "英語を止める" }));
    expect(audio.pause).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "英語を再生" }),
    ).toBeInTheDocument();
  });

  it("正常系: 英語だけの音声を鳴らし終えると、再生のボタンに戻ること", async () => {
    const { container } = renderDetail({ clip: ENGLISH[0] });
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByRole("button", { name: "英語を再生" }));
    await act(async () => audio.onended?.(new Event("ended")));
    expect(
      screen.getByRole("button", { name: "英語を再生" }),
    ).toBeInTheDocument();
  });

  it("境界: 英語だけの音声が読めなくても、再生のボタンに戻ること", async () => {
    const { container } = renderDetail({ clip: ENGLISH[0] });
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByRole("button", { name: "英語を再生" }));
    await act(async () => audio.onerror?.(new Event("error")));
    expect(
      screen.getByRole("button", { name: "英語を再生" }),
    ).toBeInTheDocument();
  });

  it("境界: 英語だけの音声が無ければ、英語のボタンを出さないこと", () => {
    renderDetail();
    expect(
      screen.queryByRole("button", { name: "英語を再生" }),
    ).not.toBeInTheDocument();
  });

  it("正常系: 「全部」で、英語の音声、和訳、単語と意味、熟語と意味を、順に鳴らすこと", async () => {
    const { container } = renderDetail({ clip: ENGLISH[0] });
    const audio = container.querySelector("audio") as HTMLAudioElement;
    await userEvent.click(screen.getByRole("button", { name: "全部を再生" }));
    expect(audio.getAttribute("src")).toBe("asset:///data/english/001.ogg");
    await act(async () => audio.onended?.(new Event("ended")));
    // 以降は、読み上げ. 1 つずつ、終わるのを待つ.
    const expected = [
      ["気楽にいこう。", "ja-JP"],
      ["easy", "en-US"],
      ["楽な", "ja-JP"],
      ["easy does it", "en-US"],
      ["落ち着いて", "ja-JP"],
      ["take", "en-US"],
      ["取る", "ja-JP"],
      ["take it easy", "en-US"],
      ["気楽にやる", "ja-JP"],
      ["so far", "en-US"],
      ["今までのところ", "ja-JP"],
    ];
    for (const [index, [text, lang]] of expected.entries()) {
      await waitFor(() => expect(speechLog).toHaveLength(index + 1));
      expect(speechLog[index]).toEqual({ text, lang });
      await act(async () => finishSpeech());
    }
    expect(
      await screen.findByRole("button", { name: "全部を再生" }),
    ).toBeInTheDocument();
  });

  it("正常系: 英語の音声が無いときは、英文も読み上げること。「全部」を押し直すと止めること", async () => {
    renderDetail({ words: [] });
    await userEvent.click(screen.getByRole("button", { name: "全部を再生" }));
    await waitFor(() => expect(speechLog).toHaveLength(1));
    expect(speechLog[0]).toEqual({ text: "Take it easy.", lang: "en-US" });
    await act(async () => finishSpeech());
    await waitFor(() => expect(speechLog).toHaveLength(2));
    await userEvent.click(screen.getByRole("button", { name: "全部を止める" }));
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    // 止めたあとは、読み終えても、続きを鳴らさない.
    await act(async () => finishSpeech());
    expect(speechLog).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "全部を再生" }),
    ).toBeInTheDocument();
  });

  it("正常系: 読み上げの途中で止めると、次の読み上げへ進まないこと", async () => {
    renderDetail();
    await userEvent.click(screen.getByRole("button", { name: "全部を再生" }));
    await waitFor(() => expect(speechLog).toHaveLength(1));
    await act(async () => finishSpeech());
    await waitFor(() => expect(speechLog).toHaveLength(2));
    await userEvent.click(screen.getByRole("button", { name: "全部を止める" }));
    await act(async () => finishSpeech());
    expect(speechLog).toHaveLength(2);
  });

  it("境界: 読み上げが使えない端末では、「全部」を出さないこと", () => {
    Reflect.deleteProperty(window, "speechSynthesis");
    renderDetail();
    expect(
      screen.queryByRole("button", { name: "全部を再生" }),
    ).not.toBeInTheDocument();
  });

  it("境界: 読み上げが使えない端末でも、画面を閉じたり、止めたりできること", async () => {
    Reflect.deleteProperty(window, "speechSynthesis");
    const { unmount } = renderDetail({ clip: ENGLISH[0] });
    await userEvent.click(screen.getByRole("button", { name: "英語を再生" }));
    await userEvent.click(screen.getByRole("button", { name: "英語を止める" }));
    unmount();
  });

  it("境界: 読み上げの途中で画面を閉じると、読み上げを止めること", async () => {
    const { unmount } = renderDetail();
    await userEvent.click(screen.getByRole("button", { name: "全部を再生" }));
    unmount();
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
  });

  it("境界: 読み上げの失敗は、続きを止めないこと", async () => {
    renderDetail({ words: [] });
    await userEvent.click(screen.getByRole("button", { name: "全部を再生" }));
    await waitFor(() => expect(speechLog).toHaveLength(1));
    await act(async () => failSpeech());
    await waitFor(() => expect(speechLog).toHaveLength(2));
  });
});
