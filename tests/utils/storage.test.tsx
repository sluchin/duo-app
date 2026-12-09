import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  isBoolean,
  isNumber,
  isString,
  usePersistentState,
} from "@/utils/storage";

describe("usePersistentState", () => {
  it("正常系: 値を保存して、次に使うときに戻すこと", () => {
    const first = renderHook(() => usePersistentState("k", 1, isNumber));
    act(() => first.result.current[1](5));
    expect(localStorage.getItem("duo-app:k")).toBe("5");
    first.unmount();
    const second = renderHook(() => usePersistentState("k", 1, isNumber));
    expect(second.result.current[0]).toBe(5);
  });

  it("境界: 保存した値が無い、壊れている、形が違うときは、初めの値を使うこと", () => {
    expect(
      renderHook(() => usePersistentState("none", 1, isNumber)).result
        .current[0],
    ).toBe(1);
    localStorage.setItem("duo-app:bad", "{broken");
    expect(
      renderHook(() => usePersistentState("bad", 2, isNumber)).result
        .current[0],
    ).toBe(2);
    localStorage.setItem("duo-app:type", '"text"');
    expect(
      renderHook(() => usePersistentState("type", 3, isNumber)).result
        .current[0],
    ).toBe(3);
  });

  it("異常系: 保存できなくても、動くこと", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("quota");
      });
    const { result } = renderHook(() =>
      usePersistentState("full", "a", isString),
    );
    act(() => result.current[1]("b"));
    expect(result.current[0]).toBe("b");
    setItem.mockRestore();
  });

  it("正常系: 値の形の確認が、型を見分けること", () => {
    expect([isBoolean(true), isBoolean(1)]).toEqual([true, false]);
    expect([isString("a"), isString(1)]).toEqual([true, false]);
    expect([isNumber(1), isNumber("1")]).toEqual([true, false]);
  });
});
