import type { ReactElement } from "react";
import type { Progress, Sentence, Track } from "../../services/tauriApi";
import {
  buildQuestions,
  recordResult,
  sectionRanges,
  type Range,
} from "../../utils/duo";
import { usePersistentState } from "../../utils/storage";

/** {@link Quiz} のプロパティ. */
export interface QuizProps {
  /** 例文の一覧. */
  sentences: Sentence[];
  /** 音声の一覧 (セクションの範囲を知るため). */
  tracks: Track[];
  /** 暗記テストの記録. */
  progress: Progress;
  /** 結果を記録に足したとき (新しい記録). */
  onProgress: (progress: Progress) => void;
}

/** 出題の途中の状態. */
interface Session {
  /** 出題の順の例文. */
  questions: Sentence[];
  /** 今の問題の位置. */
  position: number;
  /** 答え (英文) を出したか. */
  revealed: boolean;
  /** 覚えていた数. */
  correct: number;
}

/** 保存した値が, 出題の途中の状態か. */
function isSession(value: unknown): value is Session | null {
  if (value === null) {
    return true;
  }
  const session = value as Partial<Session>;
  return (
    Array.isArray(session.questions) &&
    typeof session.position === "number" &&
    typeof session.revealed === "boolean" &&
    typeof session.correct === "number"
  );
}

/**
 * 暗記テストの画面.
 *
 * セクションを選ぶと, 覚えていない例文から順に, 和訳を出す. 英文を思い出してから「答えを見る」を押し,
 * 覚えていたかを自己申告する. 結果は記録に残り, 次の出題の順に使う.
 * 出題の途中の状態は保存して, 開き直しても, 途中から続けられる.
 *
 * @param props - プロパティ.
 * @returns 画面.
 */
export function Quiz({
  sentences,
  tracks,
  progress,
  onProgress,
}: QuizProps): ReactElement {
  const [session, setSession] = usePersistentState<Session | null>(
    "quiz.session",
    null,
    isSession,
  );

  const start = (range: Range): void => {
    const questions = buildQuestions(sentences, range, progress);
    setSession({ questions, position: 0, revealed: false, correct: 0 });
  };

  if (session === null) {
    return (
      <section className="quiz">
        <p>セクションを選ぶと、和訳から英文を思い出すテストを始めます。</p>
        <div className="ranges">
          {sectionRanges(tracks).map((range) => (
            <button
              key={range.section}
              type="button"
              onClick={() => start(range)}
            >
              セクション {range.section} ({range.from}~{range.to})
            </button>
          ))}
        </div>
      </section>
    );
  }

  const { questions, position, revealed } = session;
  if (position >= questions.length) {
    return (
      <section className="quiz">
        <p className="result">
          {questions.length} 問中 {session.correct} 問、覚えていました。
        </p>
        <button type="button" onClick={() => setSession(null)}>
          セクションを選び直す
        </button>
      </section>
    );
  }

  const question = questions[position];
  const answer = (correct: boolean): void => {
    onProgress(recordResult(progress, question.no, correct));
    setSession({
      ...session,
      position: position + 1,
      revealed: false,
      correct: session.correct + (correct ? 1 : 0),
    });
  };

  return (
    <section className="quiz">
      <p className="count">
        {position + 1} / {questions.length} (No.{question.no})
      </p>
      <p className="japanese question">{question.japanese}</p>
      {revealed ? (
        <>
          <p className="english answer">{question.english}</p>
          <div className="answers">
            <button type="button" onClick={() => answer(true)}>
              覚えていた
            </button>
            <button type="button" onClick={() => answer(false)}>
              覚えていなかった
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setSession({ ...session, revealed: true })}
        >
          答えを見る
        </button>
      )}
      <button
        type="button"
        className="secondary"
        onClick={() => setSession(null)}
      >
        やめる
      </button>
    </section>
  );
}
