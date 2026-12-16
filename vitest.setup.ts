/**
 * jsdom has no IndexedDB; materialIdb rejects async without a stub.
 */
import { vi } from "vitest";

vi.mock("@/misc/util/materialIdb", () => {
  const memory = new Map<string, unknown>();
  return {
    MATERIAL_IDB_NAME: "material-e621",
    MATERIAL_IDB_STORE: "material_e621",
    materialIdbGetItem: vi.fn(async (key: string) =>
      memory.has(key) ? (memory.get(key) as unknown) : null,
    ),
    materialIdbSetItem: vi.fn(async (key: string, value: unknown) => {
      memory.set(key, value);
      return value;
    }),
    materialIdbRemoveItem: vi.fn(async (key: string) => {
      memory.delete(key);
    }),
    default: {
      getItem: vi.fn(async (key: string) =>
        memory.has(key) ? (memory.get(key) as unknown) : null,
      ),
      setItem: vi.fn(async (key: string, value: unknown) => {
        memory.set(key, value);
        return value;
      }),
      removeItem: vi.fn(async (key: string) => {
        memory.delete(key);
      }),
    },
  };
});