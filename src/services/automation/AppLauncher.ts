import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import type { InstalledAppInfo } from './types.ts';

const MULTILINGUAL_APP_ALIASES: Array<{ aliases: string[]; canonical: string }> = [
  { aliases: ['whatsapp', 'wa', 'wp', 'হোয়াটসঅ্যাপ', 'হোয়াটসঅ্যাপ'], canonical: 'WhatsApp' },
  { aliases: ['youtube', 'yt', 'ইউটিউব'], canonical: 'YouTube' },
  { aliases: ['chrome', 'google chrome', 'ক্রোম', 'ব্রাউজার'], canonical: 'Chrome' },
  { aliases: ['calculator', 'calc', 'ক্যালকুলেটর'], canonical: 'Calculator' },
  { aliases: ['settings', 'setting', 'সেটিংস'], canonical: 'Settings' },
  { aliases: ['telegram', 'tg', 'টেলিগ্রাম'], canonical: 'Telegram' },
  { aliases: ['maps', 'google maps', 'ম্যাপ'], canonical: 'Maps' },
  { aliases: ['gmail', 'mail', 'জিমেইল'], canonical: 'Gmail' },
  { aliases: ['camera', 'ক্যামেরা'], canonical: 'Camera' },
  { aliases: ['phone', 'dialer', 'call'], canonical: 'Phone' },
  { aliases: ['messages', 'sms'], canonical: 'Messages' },
  { aliases: ['facebook', 'fb', 'ফেসবুক'], canonical: 'Facebook' },
  { aliases: ['instagram', 'insta', 'ইন্সটাগ্রাম'], canonical: 'Instagram' },
  { aliases: ['spotify', 'স্পটিফাই'], canonical: 'Spotify' },
  { aliases: ['clock', 'alarm'], canonical: 'Clock' },
];

export function normalizeCanonicalAppName(query: string): string {
  const lower = query.trim().toLowerCase();
  for (const entry of MULTILINGUAL_APP_ALIASES) {
    if (entry.aliases.some((a) => lower === a || lower.includes(a))) {
      return entry.canonical;
    }
  }
  return query.trim();
}

export const AppLauncher = {
  async listInstalledApps(): Promise<InstalledAppInfo[]> {
    return DeviceAutomationBridge.getInstalledApps();
  },

  async launch(appQuery: string): Promise<{
    launched: boolean;
    installed: boolean;
    appName: string;
    packageName?: string;
    verifiedForeground?: boolean;
    error?: string;
  }> {
    const canonical = normalizeCanonicalAppName(appQuery);
    const res = await DeviceAutomationBridge.launchApp(canonical);

    if (res.launched) {
      return {
        launched: true,
        installed: true,
        appName: res.appName || canonical,
        packageName: res.packageName,
        verifiedForeground: res.verifiedForeground,
      };
    }

    // Try installed app discovery fallback if alias lookup missed custom app names
    const apps = await this.listInstalledApps();
    const lower = canonical.toLowerCase();
    const fuzzy = apps.find(
      (a) =>
        a.appName.toLowerCase() === lower ||
        a.appName.toLowerCase().includes(lower) ||
        a.packageName.toLowerCase().includes(lower)
    );
    if (fuzzy && fuzzy.packageName !== res.packageName) {
      const retry = await DeviceAutomationBridge.launchApp(fuzzy.packageName);
      if (retry.launched) {
        return {
          launched: true,
          installed: true,
          appName: retry.appName || fuzzy.appName,
          packageName: retry.packageName || fuzzy.packageName,
          verifiedForeground: retry.verifiedForeground,
        };
      }
    }

    return {
      launched: false,
      installed: Boolean(res.installed),
      appName: canonical,
      packageName: res.packageName,
      error: res.error || `${canonical} is not installed on this device.`,
    };
  },
};
