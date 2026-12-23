import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('Skydive Mode root container is scrollable on all devices with safe-area padding', () => {
  const src = read('src/pages/Skydive/SkydiveModePage.tsx');
  assert.match(src, /flex-1\s+h-full\s+min-h-0\s+w-full\s+faiza-mobile-scroll/);
  assert.match(src, /env\(safe-area-inset-bottom\)/);
  assert.match(src, /touch-pan-y/);
});

test('SkydiveActionLog scrollable area supports touch panning and overscroll containment', () => {
  const src = read('src/components/Skydive/SkydiveActionLog.tsx');
  assert.match(src, /min-h-0\s+overflow-y-auto\s+overscroll-contain\s+touch-pan-y/);
});

test('Major scrollable pages use min-h-0 and faiza-mobile-scroll', () => {
  const pages = [
    'src/pages/Settings/SettingsPage.tsx',
    'src/pages/Admin/AdminPanel.tsx',
    'src/pages/UserPanel/UserPanelPage.tsx',
    'src/pages/DeviceControl/DeviceControlPage.tsx',
    'src/pages/DeviceControl/MobileControlCenter.tsx',
    'src/pages/Vision/ScreenVisionPage.tsx',
    'src/pages/DesignLab/DesignLabPage.tsx',
    'src/pages/PersonalityStudio/PersonalityStudio.tsx',
    'src/pages/Tasks/TaskCenter.tsx',
    'src/pages/Billing/BillingDashboard.tsx',
    'src/pages/Tools/ToolsCenterPage.tsx',
    'src/pages/Ultron/UltronModePage.tsx',
    'src/pages/Agents/AgentModePage.tsx',
    'src/pages/NokiaGames/NokiaGamesPage.tsx',
    'src/pages/Memory/MemoryCenter.tsx',
  ];
  for (const p of pages) {
    const content = read(p);
    assert.ok(content.includes('faiza-mobile-scroll'), `Missing faiza-mobile-scroll in ${p}`);
    assert.ok(content.includes('min-h-0'), `Missing min-h-0 in ${p}`);
  }
});

test('Modals and overlays use dynamic viewport height (dvh) instead of legacy vh', () => {
  const files = [
    'src/components/HUD/CommandPaletteModal.tsx',
    'src/components/Gmail/GmailModal.tsx',
    'src/components/Admin/AdminPlansTab.tsx',
    'src/components/Research/ResearchWindow.tsx',
    'src/components/Research/ResearchImageGallery.tsx',
    'src/components/Memory/MemoryDetailPanel.tsx',
    'src/components/Vision/TradingHistoryTab.tsx',
    'src/pages/Billing/BillingDashboard.tsx',
    'src/pages/RetroSms/RetroSmsStudioPage.tsx',
    'src/pages/Memory/MemoryCenter.tsx',
  ];
  for (const f of files) {
    const content = read(f);
    assert.doesNotMatch(content, /max-h-\[[0-9]+vh\]/, `Found legacy vh max-height in ${f}`);
  }
});

test('AndroidManifest.xml declares all essential FAIZA permissions without duplicates', () => {
  const xml = read('android/app/src/main/AndroidManifest.xml');
  const required = [
    'android.permission.CAMERA',
    'android.permission.RECORD_AUDIO',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.READ_CONTACTS',
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    'android.permission.READ_MEDIA_IMAGES',
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.VIBRATE',
    'android.permission.RECEIVE_BOOT_COMPLETED',
  ];
  const matches = [...xml.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(matches).size, matches.length, 'Duplicate uses-permission found');
  for (const perm of required) {
    assert.ok(matches.includes(perm), `Missing Android permission: ${perm}`);
  }
});

test('FaizaAutomationPlugin.java handles camera, notifications, media, and requestAllEssentialPermissions', () => {
  const java = read('android/app/src/main/java/com/faiza/ai/FaizaAutomationPlugin.java');
  assert.match(java, /alias\s*=\s*"notifications"/);
  assert.match(java, /alias\s*=\s*"media"/);
  assert.match(java, /case\s+"camera":/);
  assert.match(java, /case\s+"media":/);
  assert.match(java, /public void requestAllEssentialPermissions\(PluginCall call\)/);
  assert.match(java, /private void cameraPermissionCallback/);
  assert.match(java, /private void notificationsPermissionCallback/);
  assert.match(java, /private void mediaPermissionCallback/);
});

test('FaizaPermissionManager.kt supports notification settings and media image checks', () => {
  const kt = read('android/app/src/main/java/com/faiza/ai/FaizaPermissionManager.kt');
  assert.match(kt, /fun hasMediaImagesPermission/);
  assert.match(kt, /fun openNotificationSettings/);
  assert.match(kt, /ACTION_APP_NOTIFICATION_SETTINGS/);
  assert.match(kt, /put\("mediaImages"/);
});

test('Device Permissions Onboarding Modal is mounted in App and PermissionStatus is inside Settings', () => {
  const app = read('src/App.tsx');
  const settings = read('src/pages/Settings/SettingsPage.tsx');
  const modal = read('src/components/Permissions/DevicePermissionsOnboardingModal.tsx');
  assert.ok(app.includes('<DevicePermissionsOnboardingModal />'));
  assert.ok(settings.includes('<PermissionStatus />'));
  assert.ok(modal.includes('faiza-mobile-scroll'));
  assert.ok(modal.includes('Allow All Essential'));
});
