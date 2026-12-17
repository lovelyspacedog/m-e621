import { describe, expect, it } from "vitest";
import {
  buildFederatedShareHref,
  federatedShareQueryFromState,
  isFederatedShareQuery,
  federatedSharePayloadEquals,
  mergeLocationQuery,
  parseFederatedShareQuery,
} from "./federatedShareLink";
import { defaultUnifiedSites } from "@/services/types";
import { createRouter, createWebHashHistory, type LocationQuery } from "vue-router";

describe("federatedShareLink", () => {
  it("detects and parses share query", () => {
    const sites = { ...defaultUnifiedSites(), furaffinity: false };
    const query = federatedShareQueryFromState({
      sites,
      feedSource: "search",
      includeTailspaceComics: true,
      layout: { feedLayout: "grid" },
      tagsQuery: "wolf",
    });
    const asQuery = query as LocationQuery;
    expect(isFederatedShareQuery(asQuery)).toBe(true);
    const parsed = parseFederatedShareQuery(asQuery);
    expect(parsed?.sites.furaffinity).toBe(false);
    expect(parsed?.layout.feedLayout).toBe("grid");
  });

  it("builds absolute hash-router href", () => {
    const router = createRouter({
      history: createWebHashHistory(),
      routes: [{ path: "/posts", name: "Posts", component: { template: "<div />" } }],
    });
    const href = buildFederatedShareHref(router, {
      sites: defaultUnifiedSites(),
      feedSource: "search",
      includeTailspaceComics: true,
      layout: {},
      tagsQuery: "order:rank",
    });
    expect(href).toContain("#/posts?");
    expect(href).toContain("fed=1");
    expect(href).toContain("tags=order");
  });

  it("mergeLocationQuery keeps tags and fed when patch only changes tags", () => {
    const current = {
      fed: "1",
      sites: "e621,blep",
      settings: "posts",
      tags: "wolf",
    } as LocationQuery;
    const merged = mergeLocationQuery(current, { tags: "fox" });
    expect(merged).toEqual({
      tags: "fox",
      fed: "1",
      sites: "e621,blep",
      settings: "posts",
    });
  });

  it("mergeLocationQuery adds settings without dropping tags or fed", () => {
    const current = {
      fed: "1",
      sites: "e621,blep",
      tags: "wolf",
    } as LocationQuery;
    const merged = mergeLocationQuery(current, { settings: "posts" });
    expect(merged.tags).toBe("wolf");
    expect(merged.fed).toBe("1");
    expect(merged.settings).toBe("posts");
  });

  it("federatedSharePayloadEquals ignores tag-only URL changes", () => {
    const sites = defaultUnifiedSites();
    const a = {
      sites,
      feedSource: "search" as const,
      includeTailspaceComics: true,
      layout: {},
    };
    expect(federatedSharePayloadEquals(a, { ...a, layout: { feedLayout: "grid" } })).toBe(
      false,
    );
    expect(federatedSharePayloadEquals(a, { ...a })).toBe(true);
  });
});