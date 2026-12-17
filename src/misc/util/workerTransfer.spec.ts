import { describe, expect, it } from "vitest";
import { plainWorkerArgs } from "./workerTransfer";

describe("plainWorkerArgs", () => {
  it("returns a deep plain copy", () => {
    const input = { tags: ["a", "b"], nested: { n: 1 } };
    const out = plainWorkerArgs(input);
    expect(out).toEqual(input);
    expect(out).not.toBe(input);
    expect(out.nested).not.toBe(input.nested);
  });
});