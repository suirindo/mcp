import type { RegistryIndex } from "./server.ts";

export function registryIndexTtlMs(value: string | undefined): number {
  if (!value || !/^[1-9][0-9]?$/u.test(value)) {
    return 0;
  }
  const seconds = Number(value);
  return seconds <= 60 ? seconds * 1_000 : 0;
}

// The loader owns fetching and verification. Only a successfully loaded,
// validated index can enter this cache; expired data is never served on error.
export function createRegistryIndexCache(
  load: () => Promise<RegistryIndex>,
  ttlMs: number,
  now: () => number = () => performance.now()
) {
  let cached: { index: RegistryIndex; expiresAt: number } | undefined;
  let inFlight: Promise<RegistryIndex> | undefined;
  let hits = 0;
  let loads = 0;

  return {
    async get(): Promise<RegistryIndex> {
      if (ttlMs <= 0) {
        loads++;
        return load();
      }
      if (cached && now() < cached.expiresAt) {
        hits++;
        return cached.index;
      }
      if (!inFlight) {
        loads++;
        inFlight = load().then((index) => {
          cached = { index, expiresAt: now() + ttlMs };
          return index;
        }).finally(() => {
          inFlight = undefined;
        });
      }
      return inFlight;
    },
    stats() {
      return { hits, loads };
    },
  };
}
