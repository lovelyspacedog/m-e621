import { describe, expect, it } from "vitest";
import {
  decryptHostSnapshot,
  encryptHostSnapshot,
  isHostSnapshotEnvelope,
} from "./hostSnapshotCrypto";

describe("hostSnapshotCrypto", () => {
  it("round-trips settings JSON", async () => {
    const settings = { activeMode: "e621", nested: { n: 1 } };
    const envelope = await encryptHostSnapshot(settings, "test-passphrase");
    expect(isHostSnapshotEnvelope(envelope)).toBe(true);
    const out = await decryptHostSnapshot(envelope, "test-passphrase");
    expect(out).toEqual(settings);
  });

  it("rejects wrong passphrase", async () => {
    const envelope = await encryptHostSnapshot({ x: 1 }, "right");
    await expect(decryptHostSnapshot(envelope, "wrong")).rejects.toThrow();
  });
});