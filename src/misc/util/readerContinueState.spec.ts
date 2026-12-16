import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import clone from "clone";
import { defaultSettings } from "@/services/defaultSettings";
import { useMainStore } from "@/services/state";
import { toPlain } from "@/services/PersistanceService";
import {
  migrateReaderContinueFromLocalStorage,
  poolReaderContinueKey,
  writePoolResumeToState,
} from "./readerContinueState";
import { savePoolResumePost } from "./comicReader";

const mockStorage = () => {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    key(i: number) {
      return Object.keys(store)[i] ?? null;
    },
    getItem(k: string) {
      return store[k] ?? null;
    },
    setItem(k: string, v: string) {
      store[k] = v;
    },
    removeItem(k: string) {
      delete store[k];
    },
    clear() {
      store = {};
    },
  } satisfies Storage;
};

describe("readerContinueState", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", mockStorage());
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("writes pool resume to main and survives sanitized export", () => {
    const main = useMainStore();
    savePoolResumePost("e621", 12, 99);
    const key = poolReaderContinueKey("e621", 12);
    expect(main.readerContinue.pools[key]?.postId).toBe(99);
    const plain = clone(defaultSettings);
    plain.readerContinue = main.readerContinue;
    const roundTrip = JSON.parse(JSON.stringify(toPlain(plain))) as typeof plain;
    expect(roundTrip.readerContinue.pools[key]?.postId).toBe(99);
  });

  it("migrates localStorage pool keys into main on upgrade", () => {
    const state = clone(defaultSettings);
    localStorage.setItem("pools-resume:e621:5", "88");
    localStorage.setItem("pools-resume-at:e621:5", String(Date.now()));
    migrateReaderContinueFromLocalStorage(state);
    expect(state.readerContinue.pools["e621:5"]?.postId).toBe(88);
  });

  it("writePoolResumeToState sets updatedAt", () => {
    const state = clone(defaultSettings);
    writePoolResumeToState(state, "blep", 3, 7);
    expect(state.readerContinue.pools["blep:3"]).toMatchObject({
      postId: 7,
    });
  });
});