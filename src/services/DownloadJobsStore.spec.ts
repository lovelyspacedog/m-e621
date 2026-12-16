import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useDownloadJobsStore } from "./DownloadJobsStore";
import { useMainStore } from "./state";

describe("DownloadJobsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("cancelRemux aborts the in-flight remux controller", () => {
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

  it("persists session rows to main.downloadHistory", () => {
    const jobs = useDownloadJobsStore();
    jobs.endRemux("2 remuxed");
    const main = useMainStore();
    expect(main.downloadHistory.rows[0]?.label).toBe("2 remuxed");
    expect(jobs.session[0]?.label).toBe("2 remuxed");
  });

  it("cancelCbz aborts CBZ and counts toward pending", () => {
    const jobs = useDownloadJobsStore();
    const abort = new AbortController();
    jobs.beginCbz("Pool CBZ · test", abort);
    expect(jobs.cbzActive).toBe(true);
    expect(jobs.pendingCount).toBe(1);
    jobs.cancelCbz();
    expect(abort.signal.aborted).toBe(true);
    jobs.endCbz("CBZ cancelled", "failed");
    expect(jobs.cbzActive).toBe(false);
  });
});
