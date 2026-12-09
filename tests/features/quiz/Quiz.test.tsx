import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Quiz } from "@/features/quiz/Quiz";
import { EMPTY, SENTENCES, TRACKS } from "../../fixtures";

describe("Quiz", () => {
  it("正常系: セクションの選択から始まること", () => {
    render(
      <Quiz
        sentences={SENTENCES}
        tracks={TRACKS}
        progress={EMPTY}
        onProgress={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    ).toBeInTheDocument();
  });

  it("正常系: 和訳を出し、答えを見て、自己申告で記録を渡し、結果を出すこと", async () => {
    const onProgress = vi.fn();
    render(
      <Quiz
        sentences={SENTENCES.slice(0, 2)}
        tracks={TRACKS}
        progress={EMPTY}
        onProgress={onProgress}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    );
    expect(screen.getByText("意志を尊重しなければ。")).toBeInTheDocument();
    expect(screen.getByText("1 / 2 (No.1)")).toBeInTheDocument();
    expect(
      screen.queryByText("We must respect the will."),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "答えを見る" }));
    expect(screen.getByText("We must respect the will.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "覚えていた" }));
    expect(onProgress).toHaveBeenLastCalledWith({
      records: [{ no: 1, correct: 1, wrong: 0 }],
    });
    await userEvent.click(screen.getByRole("button", { name: "答えを見る" }));
    await userEvent.click(
      screen.getByRole("button", { name: "覚えていなかった" }),
    );
    expect(onProgress).toHaveBeenLastCalledWith({
      records: [{ no: 2, correct: 0, wrong: 1 }],
    });
    expect(
      screen.getByText("2 問中 1 問、覚えていました。"),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "セクションを選び直す" }),
    );
    expect(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    ).toBeInTheDocument();
  });

  it("正常系: 途中でやめると、セクションの選択へ戻ること", async () => {
    render(
      <Quiz
        sentences={SENTENCES}
        tracks={TRACKS}
        progress={EMPTY}
        onProgress={vi.fn()}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "やめる" }));
    expect(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    ).toBeInTheDocument();
  });

  it("正常系: 出題の途中の状態を保存して、開き直すと、途中から続けられること", async () => {
    const first = render(
      <Quiz
        sentences={SENTENCES}
        tracks={TRACKS}
        progress={EMPTY}
        onProgress={vi.fn()}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "答えを見る" }));
    first.unmount();
    render(
      <Quiz
        sentences={SENTENCES}
        tracks={TRACKS}
        progress={EMPTY}
        onProgress={vi.fn()}
      />,
    );
    expect(screen.getByText("1 / 2 (No.1)")).toBeInTheDocument();
    expect(screen.getByText("We must respect the will.")).toBeInTheDocument();
  });

  it("境界: 保存した状態が壊れているときは、セクションの選択から始めること", () => {
    localStorage.setItem("duo-app:quiz.session", '{"questions":1}');
    render(
      <Quiz
        sentences={SENTENCES}
        tracks={TRACKS}
        progress={EMPTY}
        onProgress={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "セクション 1 (1~2)" }),
    ).toBeInTheDocument();
  });
});
