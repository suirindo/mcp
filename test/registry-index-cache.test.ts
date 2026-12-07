import { describe, expect, it, vi } from "vitest";

import { createRegistryIndexCache, registryIndexTtlMs } from "../src/registry-index-cache.ts";

const oldIndex = { components: [{ name: "old" }] };
const newIndex = { components: [{ name: "new" }] };

describe("registry index cache", () => {
  it.each([undefined, "", "0", "-1", "1.5", "1e1", "61", "9999999999999999999"])(
    "keeps caching disabled for %s",
    (value) => expect(registryIndexTtlMs(value)).toBe(0)
  );

  it.each([["1", 1_000], ["60", 60_000]])(
    "interprets %s as seconds",
    (value, expected) => expect(registryIndexTtlMs(value)).toBe(expected)
  );

  it("shares a refresh across simultaneous calls only when enabled", async () => {
    const load = vi.fn(async () => oldIndex);
    const disabled = createRegistryIndexCache(load, 0, () => 0);
    await Promise.all([disabled.get(), disabled.get()]);
    expect(disabled.stats()).toEqual({ hits: 0, loads: 2 });

    load.mockClear();
    const enabled = createRegistryIndexCache(load, 10, () => 0);
    await expect(Promise.all([enabled.get(), enabled.get()])).resolves.toEqual([oldIndex, oldIndex]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads again with caching disabled, even without a time advance", async () => {
    const load = vi.fn().mockResolvedValueOnce(oldIndex).mockResolvedValueOnce(newIndex);
    const cache = createRegistryIndexCache(load, 0, () => 0);

    await expect(cache.get()).resolves.toEqual(oldIndex);
    await expect(cache.get()).resolves.toEqual(newIndex);
    expect(cache.stats()).toEqual({ hits: 0, loads: 2 });
  });

  it("counts a hit before expiry and reloads at the exact expiry", async () => {
    let now = 100;
    const load = vi.fn().mockResolvedValueOnce(oldIndex).mockResolvedValueOnce(newIndex);
    const cache = createRegistryIndexCache(load, 10, () => now);

    await expect(cache.get()).resolves.toEqual(oldIndex);
    now = 109;
    await expect(cache.get()).resolves.toEqual(oldIndex);
    expect(load).toHaveBeenCalledTimes(1);
    now = 110;
    await expect(cache.get()).resolves.toEqual(newIndex);
    expect(cache.stats()).toEqual({ hits: 1, loads: 2 });
  });

  it("never reuses an expired index or remembers a failed load", async () => {
    let now = 0;
    const load = vi.fn().mockResolvedValueOnce(oldIndex)
      .mockRejectedValueOnce(new Error("index failed validation"))
      .mockResolvedValueOnce(newIndex);
    const cache = createRegistryIndexCache(load, 10, () => now);

    await expect(cache.get()).resolves.toEqual(oldIndex);
    now = 10;
    await expect(cache.get()).rejects.toThrow("index failed validation");
    await expect(cache.get()).resolves.toEqual(newIndex);
    expect(cache.stats()).toEqual({ hits: 0, loads: 3 });
  });
});
