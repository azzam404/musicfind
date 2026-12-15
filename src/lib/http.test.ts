import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createThrottle, getJson, UpstreamError } from "./http";

const schema = z.object({ ok: z.boolean() });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("getJson", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("returns the parsed body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ ok: true })));
    await expect(getJson("https://x.test", schema, { source: "deezer" })).resolves.toEqual({ ok: true });
  });

  it("retries transient failures, then succeeds", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getJson("https://x.test", schema, { source: "musicbrainz", retries: 1 })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 404", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}, 404));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getJson("https://x.test", schema, { source: "musicbrainz" })).rejects.toMatchObject({
      name: "UpstreamError",
      status: 404,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a body that does not match the schema", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ ok: "yes" })));
    await expect(getJson("https://x.test", schema, { source: "deezer" })).rejects.toBeInstanceOf(UpstreamError);
  });

  it("sends a User-Agent and opts into caching only when asked", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await getJson("https://x.test", schema, { source: "deezer", revalidate: 60 });
    await getJson("https://x.test", schema, { source: "deezer" });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ next: { revalidate: 60 }, headers: { "User-Agent": expect.any(String) } });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ cache: "no-store" });
  });
});

describe("createThrottle", () => {
  it("spaces task starts by the interval", async () => {
    vi.useFakeTimers();
    const throttle = createThrottle(1000);
    const starts: number[] = [];
    const task = async () => {
      starts.push(Date.now());
    };
    const all = Promise.all([throttle(task), throttle(task), throttle(task)]);
    await vi.runAllTimersAsync();
    await all;
    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(1000);
    expect(starts[2] - starts[1]).toBeGreaterThanOrEqual(1000);
  });
});
