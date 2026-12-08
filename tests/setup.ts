import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// jsdom は, メディアの再生を実装していない.
Object.defineProperty(HTMLMediaElement.prototype, "play", {
  configurable: true,
  value: vi.fn().mockResolvedValue(undefined),
});
Object.defineProperty(HTMLMediaElement.prototype, "pause", {
  configurable: true,
  value: vi.fn(),
});
