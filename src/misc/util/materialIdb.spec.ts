import { describe, expect, it } from "vitest";
import {
  MATERIAL_IDB_NAME,
  MATERIAL_IDB_STORE,
  materialIdbGetItem,
  materialIdbRemoveItem,
  materialIdbSetItem,
} from "./materialIdb";

describe("materialIdb", () => {
  it("exports legacy localForage db + store names", () => {
    expect(MATERIAL_IDB_NAME).toBe("material-e621");
    expect(MATERIAL_IDB_STORE).toBe("material_e621");
  });

  it("round-trips values through the vitest memory stub", async () => {
    await materialIdbSetItem("test-key", { ok: true, n: 1 });
    expect(await materialIdbGetItem<{ ok: boolean; n: number }>("test-key")).toEqual({
      ok: true,
      n: 1,
    });
    await materialIdbRemoveItem("test-key");
    expect(await materialIdbGetItem("test-key")).toBeNull();
  });
});