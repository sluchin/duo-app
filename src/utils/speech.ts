/** 読み上げる言語. */
export type SpeechLang = "en-US" | "ja-JP";

/**
 * 端末の読み上げ (音声合成) を使えるか.
 *
 * @returns 使えるとき `true`.
 */
export function speechSupported(): boolean {
  return "speechSynthesis" in window;
}

/**
 * 文字を読み上げる. 読み終えるか, 止められるか, 失敗すると終わる.
 *
 * @param text - 読み上げる文字 (「〜」は読まない).
 * @param lang - 言語.
 * @returns 終わると解決する約束.
 */
export function speak(text: string, lang: SpeechLang): Promise<void> {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text.replaceAll("〜", ""));
    utterance.lang = lang;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

/** 読み上げを止める. */
export function cancelSpeech(): void {
  window.speechSynthesis.cancel();
}
