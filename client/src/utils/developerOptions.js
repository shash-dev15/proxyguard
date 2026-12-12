import { Capacitor, registerPlugin } from '@capacitor/core';

const DeveloperOptions = registerPlugin('DeveloperOptions');

export async function isDeveloperOptionsEnabled() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return false;
  }
  try {
    const res = await DeveloperOptions.isDeveloperOptionsEnabled();
    return Boolean(res?.enabled);
  } catch {
    return false;
  }
}

export async function openDeveloperSettings() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return false;
  }
  try {
    await DeveloperOptions.openDeveloperSettings();
    return true;
  } catch {
    return false;
  }
}
