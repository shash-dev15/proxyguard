import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

const DEVICE_KEY = 'proxyguard_device_id';

let cachedId = null;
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
 * Returns hardware ANDROID_ID via Capacitor Device.getId() on native Android/iOS,
 * falling back to FingerprintJS (or localStorage UUID) on desktop browsers.
 */
export async function getDeviceIdentity() {
  if (cachedId) return cachedId;

  if (Capacitor.isNativePlatform()) {
    try {
      const info = await Device.getId();
      if (info?.identifier) {
        cachedId = info.identifier;
        localStorage.setItem(DEVICE_KEY, cachedId);
        return cachedId;
      }
    } catch {
      // Fallback below if native bridge fails
    }
  }

  const stored = localStorage.getItem(DEVICE_KEY);
  try {
    if (!fpPromise) {
      fpPromise = FingerprintJS.load();
    }
    const fp = await fpPromise;
    const result = await fp.get();
    if (result?.visitorId) {
      cachedId = result.visitorId;
      localStorage.setItem(DEVICE_KEY, cachedId);
      return cachedId;
    }
  } catch {
    // Privacy shields or ad-blockers may block FingerprintJS
  }

  cachedId = stored || getFallbackLocalId();
  return cachedId;
}

export const getDeviceId = getDeviceIdentity;
