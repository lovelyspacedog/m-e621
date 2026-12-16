import { describe, expect, it } from "vitest";
import {
  historyLengthRange,
  postLimitRanges,
  toWholeNumber,
} from "./wholeNumber";

describe("toWholeNumber", () => {
  it("rounds and clamps within range", () => {
    expect(
      toWholeNumber(319.6, postLimitRanges.postListFetchLimit, 30),
    ).toBe(320);
    expect(toWholeNumber(9.2, postLimitRanges.postListFetchLimit, 30)).toBe(10);
    expect(toWholeNumber(9999, postLimitRanges.tagFetchLimit, 30)).toBe(500);
  });

  it("returns fallback for invalid input", () => {
    expect(toWholeNumber("", historyLengthRange, 100)).toBe(100);
    expect(toWholeNumber(null, historyLengthRange, 100)).toBe(100);
    expect(toWholeNumber(Number.NaN, historyLengthRange, 100)).toBe(100);
  });
});