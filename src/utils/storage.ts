import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/** 保存する名前の頭に付ける文字 (ほかのデータと混ざらないように). */
const PREFIX = "duo-app:";

/**
 * 保存した値を読みます.
 *
 * @param key - 名前.
 * @param initial - 保存した値が無い, 壊れている, 形が違うときの値.
 * @param valid - 値の形の確認.
 * @returns 保存した値. 読めなければ `initial`.
 */
function read<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T,
): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) {
      return initial;
    }
    const value: unknown = JSON.parse(raw);
    return valid(value) ? value : initial;
  } catch {
    return initial;
  }
}

/**
 * 値を保存する, `useState` です. アプリを閉じて開き直しても, 同じ値から始まります.
 *
 * 保存できないとき (容量の上限など) は, 保存せずに動く.
 *
 * @param key - 保存する名前.
 * @param initial - 保存した値が無いときの値.
 * @param valid - 保存した値の形の確認 (形が違えば, `initial` を使う).
 * @returns `useState` と同じ, 値と, 値を替える関数.
 */
export function usePersistentState<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => read(key, initial, valid));
  useEffect(() => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // 保存できなくても, 動かし続ける.
    }
  }, [key, value]);
  return [value, setValue];
}

/** 値が真偽値か. */
export const isBoolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

/** 値が文字列か. */
export const isString = (value: unknown): value is string =>
  typeof value === "string";

/** 値が数か. */
export const isNumber = (value: unknown): value is number =>
  typeof value === "number";
