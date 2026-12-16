import { describe, expect, it } from "vitest";
import { BlacklistMode } from "@/services/types";
import type { ISettingsServiceState } from "@/services/types";
import type { EnhancedPost } from "@/worker/ApiService";
import {
  buildFederatedCoachPreviews,
  postsForUnifiedChild,
  previewCoachTagForChild,
  signedInFederatedPushTargets,
} from "./blacklistCoachFederatedPreview";

const blankState = (active: ISettingsServiceState["activeMode"]): ISettingsServiceState =>
  ({
    activeMode: active,
    blacklist: { mode: BlacklistMode.blur, tags: [], hideServerSideBlacklisted: false },
    profiles: {
      e621: {
        account: { username: "u", apiKey: "k" },
        blacklist: { mode: BlacklistMode.blur, tags: [], hideServerSideBlacklisted: false },
      },
      furbooru: {
        account: { username: null, apiKey: "fb" },
        blacklist: { mode: BlacklistMode.blur, tags: [], hideServerSideBlacklisted: false },
      },
      itaku: {
        account: { username: null, apiKey: null },
        blacklist: { mode: BlacklistMode.blur, tags: [], hideServerSideBlacklisted: false },
      },
    },
  }) as unknown as ISettingsServiceState;

const post = (
  id: number,
  origin: string,
  tags: Record<string, string[]>,
): EnhancedPost =>
  ({
    id,
    tags,
    flags: {},
    __meta: { originMode: origin },
  }) as unknown as EnhancedPost;

describe("blacklistCoachFederatedPreview", () => {
  it("lists signed-in push targets except active mode", () => {
    const state = blankState("e621");
    expect(signedInFederatedPushTargets(state).sort()).toEqual(["furbooru"]);
  });

  it("filters sample posts by child origin", () => {
    const posts = [
      post(1, "e621", { general: ["wolf"] }),
      post(2, "furbooru", { general: ["fox"] }),
    ];
    expect(postsForUnifiedChild(posts, "furbooru")).toHaveLength(1);
  });

  it("previews remapped collateral per child", () => {
    const state = blankState("e621");
    const posts = [
      post(1, "furbooru", { general: ["wolf"] }),
      post(2, "furbooru", { general: ["dragon"] }),
    ];
    const row = previewCoachTagForChild(state, "furbooru", "species:wolf", posts);
    expect(row.remappedLine).toEqual(["wolf"]);
    expect(row.collateral).toEqual({ hits: 1, total: 2 });
  });

  it("buildFederatedCoachPreviews maps each suggestion tag", () => {
    const state = blankState("e621");
    const posts = [post(1, "furbooru", { general: ["wolf"] })];
    const map = buildFederatedCoachPreviews(state, posts, ["species:wolf"]);
    expect(map["species:wolf"]).toHaveLength(1);
    expect(map["species:wolf"]![0]!.remappedLine).toEqual(["wolf"]);
  });
});