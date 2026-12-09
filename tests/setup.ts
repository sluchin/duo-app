import "@testing-library/jest-dom/vitest";
import { beforeEach, vi } from "vitest";

// jsdom は, メディアの再生を実装していない.
Object.defineProperty(HTMLMediaElement.prototype, "play", {
  configurable: true,
  value: vi.fn().mockResolvedValue(undefined),
});
Object.defineProperty(HTMLMediaElement.prototype, "pause", {
  configurable: true,
  value: vi.fn(),
});

// 画面の状態の保存 (localStorage) を, テストごとに空にする.
beforeEach(() => localStorage.clear());

// jsdom は, 要素のスクロールを実装していない.
Element.prototype.scrollIntoView = vi.fn();
