export const SUBJECTS = [
  "数学", "英語", "国語", "化学", "物理", "生物", "日本史", "世界史", "地理", "公共", "情報", "その他",
] as const;

export const QUESTION_VISIBILITIES = ["public", "followers", "close_friends"] as const;

export type QuestionVisibility = (typeof QUESTION_VISIBILITIES)[number];

export const QUESTION_TITLE_MAX_LENGTH = 80;
export const QUESTION_BODY_MAX_LENGTH = 2000;
