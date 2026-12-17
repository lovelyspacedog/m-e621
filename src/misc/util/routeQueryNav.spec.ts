import { describe, expect, it, vi } from "vitest";
import {
  pushRouteQueryPatch,
  replaceCurrentRouteQuery,
  routeQueryReplaceTarget,
} from "./routeQueryNav";

const mockRouter = (query: Record<string, string>, path = "/posts") => {
  const currentRoute = {
    name: "Posts",
    path,
    params: {},
    hash: "",
    query,
  };
  return {
    currentRoute: { value: currentRoute },
    replace: vi.fn(async () => undefined),
    push: vi.fn(async () => undefined),
  };
};

describe("routeQueryNav", () => {
  it("replace includes path and name for hash history", async () => {
    const router = mockRouter({ tags: "wolf", fed: "1", sites: "e621" });
    await replaceCurrentRouteQuery(router as never, { settings: "posts" });
    expect(router.replace).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Posts",
        path: "/posts",
        query: expect.objectContaining({
          tags: "wolf",
          fed: "1",
          sites: "e621",
          settings: "posts",
        }),
      }),
    );
  });

  it("pushRouteQueryPatch merges tags on Posts", async () => {
    const router = mockRouter({
      tags: "wolf",
      fed: "1",
      settings: "posts",
    });
    await pushRouteQueryPatch(router as never, {
      name: "Posts",
      query: { tags: "fed_grok" },
    });
    expect(router.push).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Posts",
        query: expect.objectContaining({
          tags: "fed_grok",
          fed: "1",
          settings: "posts",
        }),
      }),
    );
  });

  it("routeQueryReplaceTarget copies params", () => {
    const router = mockRouter({ tags: "a" });
    const target = routeQueryReplaceTarget(router as never, { tags: "b" });
    expect(target).toMatchObject({ name: "Posts", path: "/posts", params: {} });
  });
});