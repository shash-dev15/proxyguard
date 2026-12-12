import FingerprintJS from '@fingerprintjs/fingerprintjs';

const DEVICE_KEY = 'proxyguard_device_id';

let cachedVisitorId = null;
let fpPromise = null;

function getFallbackLocalId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `pg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

/**
 * Generates a persistent browser visitorId via FingerprintJS,
 * falling back to a localStorage UUID if blocked by browser privacy shields.
 */
export async function getDeviceId() {
  if (cachedVisitorId) return cachedVisitorId;

  const stored = localStorage.getItem(DEVICE_KEY);
  try {
    if (!fpPromise) {
      fpPromise = FingerprintJS.load();
    }
    const fp = await fpPromise;
    const result = await fp.get();
    if (result?.visitorId) {
      cachedVisitorId = result.visitorId;
      localStorage.setItem(DEVICE_KEY, cachedVisitorId);
      return cachedVisitorId;
    }
  } catch {
    // Privacy shields or ad-blockers may block FingerprintJS; fall back to localStorage UUID
  }

  cachedVisitorId = stored || getFallbackLocalId();
  return cachedVisitorId;
}
