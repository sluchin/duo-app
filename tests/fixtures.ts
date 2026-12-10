import type {
  EnglishClip,
  Progress,
  Sentence,
  SentenceWords,
  Track,
} from "@/services/tauriApi";

/** テスト用の例文 (1 から 4). */
export const SENTENCES: Sentence[] = [
  {
    no: 1,
    english: "We must respect the will.",
    japanese: "意志を尊重しなければ。",
  },
  { no: 2, english: "Take it easy.", japanese: "気楽にいこう。" },
  {
    no: 3,
    english: "Equality is guaranteed.",
    japanese: "平等は保障されている。",
  },
  { no: 4, english: "Natto smells awful.", japanese: "納豆は臭い。" },
];

/** テスト用の音声 (1~2 と 3 と 4). */
export const TRACKS: Track[] = [
  { section: 1, start: 1, end: 2, path: "/data/audio/01 - 001-002.ogg" },
  { section: 2, start: 3, end: 3, path: "/data/audio/02 - 003.ogg" },
  { section: 3, start: 4, end: 4, path: "/data/audio/03 - 004.ogg" },
];

/** テスト用の、英語だけの音声 (1 と 3). */
export const ENGLISH: EnglishClip[] = [
  { no: 1, path: "/data/english/001.ogg" },
  { no: 3, path: "/data/english/003.ogg" },
];

/** テスト用の、単語と熟語 (例文 2 だけ). */
export const WORDS: SentenceWords[] = [
  {
    no: 2,
    words: [
      {
        word: "take it easy",
        meaning: "気楽にやる",
        idiom: true,
        pos: "",
        head: "take",
        headMeaning: "取る",
        headPos: "動詞",
        pronunciation: "",
        headPronunciation: "teɪk",
      },
      {
        word: "easy",
        meaning: "楽な",
        idiom: false,
        pos: "形容詞",
        pronunciation: "ˈizi",
        head: "",
        headMeaning: "",
        headPos: "",
        headPronunciation: "",
      },
      {
        word: "so far",
        meaning: "今までのところ",
        idiom: true,
        pos: "",
        head: "",
        headMeaning: "",
        headPos: "",
        pronunciation: "",
        headPronunciation: "",
      },
      {
        word: "easy does it",
        meaning: "落ち着いて",
        idiom: true,
        pos: "",
        head: "Easy",
        headMeaning: "楽な",
        headPos: "形容詞",
        pronunciation: "",
        headPronunciation: "ˈizi",
      },
    ],
  },
];

/** 空の記録. */
export const EMPTY: Progress = { records: [] };
