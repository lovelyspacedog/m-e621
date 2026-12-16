export interface Range {
  min: number;
  max: number;
}

export function toWholeNumber(value: unknown, range: Range, fallback: number): number {
  const number = Number(value);
  if (value === null || value === "" || !Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(range.max, Math.max(range.min, Math.round(number)));
}

export const postLimitRanges = {
  postListFetchLimit: { min: 10, max: 320 },
  tagFetchLimit: { min: 10, max: 500 },
  sidebarSuggestionLimit: { min: 0, max: 500 },
} satisfies Record<string, Range>;

export const historyLengthRange: Range = { min: 0, max: 100_000 };

export function clampPostLimits(
  posts: {
    postListFetchLimit: number;
    tagFetchLimit: number;
    sidebarSuggestionLimit: number;
  },
  fallbacks: {
    postListFetchLimit: number;
    tagFetchLimit: number;
    sidebarSuggestionLimit: number;
  },
) {
  posts.postListFetchLimit = toWholeNumber(
    posts.postListFetchLimit,
    postLimitRanges.postListFetchLimit,
    fallbacks.postListFetchLimit,
  );
  posts.tagFetchLimit = toWholeNumber(
    posts.tagFetchLimit,
    postLimitRanges.tagFetchLimit,
    fallbacks.tagFetchLimit,
  );
  posts.sidebarSuggestionLimit = toWholeNumber(
    posts.sidebarSuggestionLimit,
    postLimitRanges.sidebarSuggestionLimit,
    fallbacks.sidebarSuggestionLimit,
  );
}

export function clampHistoryMaxLength(
  history: { maxLength: number },
  fallback: number,
) {
  history.maxLength = toWholeNumber(history.maxLength, historyLengthRange, fallback);
}