import { describe, expect, it, vi } from "vitest";
import {
  feedSeenFollowingKey,
  recordFederatedFollowingByChild,
  splitPostsByUnifiedChild,
} from "./federatedFollowingHome";

describe("splitPostsByUnifiedChild", () => {
  it("groups posts by origin mode", () => {
    const posts = [
      { id: 1, __meta: { originMode: "inkbunny" } },
      { id: 2, __meta: { originMode: "furaffinity" } },
      { id: 3, __meta: { originMode: "inkbunny" } },
    ];
    const grouped = splitPostsByUnifiedChild(posts);
    expect(grouped.inkbunny?.map((p) => p.id)).toEqual([1, 3]);
    expect(grouped.furaffinity?.map((p) => p.id)).toEqual([2]);
  });
});

describe("recordFederatedFollowingByChild", () => {
  it("records feed seen per following-capable child", () => {
    const recordFeedSeenCheck = vi.fn();
    recordFederatedFollowingByChild(
      { recordFeedSeenCheck },
      [
        { id: 1, created_at: "2020-01-02", __meta: { originMode: "inkbunny" } },
        { id: 2, created_at: "2020-01-01", __meta: { originMode: "itaku" } },
      ],
      ["inkbunny", "itaku"],
    );
    expect(recordFeedSeenCheck).toHaveBeenCalledTimes(2);
    expect(recordFeedSeenCheck).toHaveBeenCalledWith(
      feedSeenFollowingKey("inkbunny"),
      expect.arrayContaining([expect.objectContaining({ id: 1 })]),
    );
    expect(recordFeedSeenCheck).toHaveBeenCalledWith(
      feedSeenFollowingKey("itaku"),
      expect.arrayContaining([expect.objectContaining({ id: 2 })]),
    );
  });
});