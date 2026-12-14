import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useDownloadJobsStore } from "./DownloadJobsStore";

describe("DownloadJobsStore remux", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("cancelRemux aborts the in-flight controller", () => {
    const jobs = useDownloadJobsStore();
    const abort = new AbortController();
    jobs.beginRemux("Remux 1/2", abort);
    expect(jobs.remuxActive).toBe(true);
    expect(jobs.pendingCount).toBe(1);
    jobs.cancelRemux();
    expect(abort.signal.aborted).toBe(true);
    jobs.endRemux("1 remuxed, cancelled");
    expect(jobs.remuxActive).toBe(false);
    expect(jobs.session[0]?.label).toContain("cancelled");
  });
});
