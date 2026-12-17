import { describe, expect, it } from "vitest";
import {
  buildFederatedShareHref,
  federatedShareQueryFromState,
  isFederatedShareQuery,
  mergeRouteQueryPreserving,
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

  it("mergeRouteQueryPreserving keeps settings and fed when merging partial query", () => {
    const current = {
      fed: "1",
      sites: "e621,blep",
      settings: "posts",
      tags: "wolf",
    } as LocationQuery;
    const merged = mergeRouteQueryPreserving(current, { tags: "fox" });
    expect(merged).toEqual({
      tags: "fox",
      fed: "1",
      sites: "e621,blep",
      settings: "posts",
    });
  });
});