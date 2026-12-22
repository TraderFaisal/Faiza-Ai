import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTemplateToDesign,
  buildBarrelClipPathD,
  buildScreenBackgroundCss,
  cloneDesign,
  DEFAULT_BENGALI_SMS,
  DEFAULT_RETRO_DESIGN,
  formatRetroClock,
  getBatteryBars,
  getRetroFontFamily,
  RETRO_FONT_OPTIONS,
  RETRO_TEMPLATE_PRESETS,
  RETRO_THEME_PRESETS,
} from '../src/constants/retroSmsPresets.ts';
import {
  dataUrlToBlob,
  formatFileSize,
  getExportDimensions,
  getExportMimeType,
  slugifyFileName,
} from '../src/services/retroSmsExport.ts';

test('DEFAULT_RETRO_DESIGN matches Nokia orange reference defaults', () => {
  assert.equal(DEFAULT_RETRO_DESIGN.name, 'Classic Orange Nokia');
  assert.equal(DEFAULT_RETRO_DESIGN.text.content, DEFAULT_BENGALI_SMS);
  assert.equal(DEFAULT_RETRO_DESIGN.footer.signature, 'Tukutuku');
  assert.equal(DEFAULT_RETRO_DESIGN.footer.menuLabel, 'Menu');
  assert.equal(DEFAULT_RETRO_DESIGN.footer.backLabel, 'Back');
  assert.equal(DEFAULT_RETRO_DESIGN.statusBar.clockValue, '10:34');
  assert.equal(DEFAULT_RETRO_DESIGN.background.themeId, 'nokia-orange');
});

test('all 8 theme presets and 10 template presets are valid', () => {
  assert.equal(RETRO_THEME_PRESETS.length, 8);
  assert.equal(RETRO_TEMPLATE_PRESETS.length, 10);

  const hexPattern = /^#[0-9A-Fa-f]{6}$/;
  for (const theme of RETRO_THEME_PRESETS) {
    assert.ok(theme.id.length > 0);
    assert.ok(hexPattern.test(theme.accentHex), `Invalid accent hex: ${theme.accentHex}`);
    assert.ok(hexPattern.test(theme.textColor), `Invalid text hex: ${theme.textColor}`);
    assert.ok(hexPattern.test(theme.background.color1));
    assert.ok(hexPattern.test(theme.background.color2));
    assert.ok(hexPattern.test(theme.background.color3));
  }

  for (const template of RETRO_TEMPLATE_PRESETS) {
    assert.ok(template.id.length > 0);
    assert.ok(template.name.length > 0);
    assert.ok(template.category.length > 0);
    assert.ok(template.patch.text?.content && template.patch.text.content.length > 0);
  }
});

test('all Retro font options include Bengali-safe fallback', () => {
  assert.equal(RETRO_FONT_OPTIONS.length, 6);
  for (const option of RETRO_FONT_OPTIONS) {
    assert.ok(
      option.family.includes('Noto Sans Bengali'),
      `Font ${option.id} missing Noto Sans Bengali fallback`
    );
    assert.equal(getRetroFontFamily(option.id), option.family);
  }
});

test('buildScreenBackgroundCss supports solid, gradient2, gradient3, and radial modes', () => {
  const base = DEFAULT_RETRO_DESIGN.background;
  assert.equal(
    buildScreenBackgroundCss({ ...base, mode: 'solid', color2: '#FF9500' }),
    '#FF9500'
  );
  assert.equal(
    buildScreenBackgroundCss({ ...base, mode: 'gradient2', angle: 135, color1: '#111111', color2: '#222222' }),
    'linear-gradient(135deg, #111111 0%, #222222 100%)'
  );
  assert.equal(
    buildScreenBackgroundCss({
      ...base,
      mode: 'gradient3',
      angle: 90,
      color1: '#111111',
      color2: '#222222',
      color3: '#333333',
    }),
    'linear-gradient(90deg, #111111 0%, #222222 52%, #333333 100%)'
  );
  assert.ok(buildScreenBackgroundCss({ ...base, mode: 'radial' }).startsWith('radial-gradient('));
});

test('formatRetroClock handles 12h and 24h edge cases', () => {
  assert.equal(formatRetroClock('00:05', '24h'), '00:05');
  assert.equal(formatRetroClock('00:05', '12h'), '12:05 AM');
  assert.equal(formatRetroClock('12:00', '12h'), '12:00 PM');
  assert.equal(formatRetroClock('10:34', '24h'), '10:34');
  assert.equal(formatRetroClock('10:34', '12h'), '10:34 AM');
  assert.equal(formatRetroClock('21:14', '12h'), '9:14 PM');
  assert.equal(formatRetroClock('21:14', '24h'), '21:14');
});

test('getBatteryBars maps percentages accurately', () => {
  assert.equal(getBatteryBars(0), 0);
  assert.equal(getBatteryBars(8), 0);
  assert.equal(getBatteryBars(15), 1);
  assert.equal(getBatteryBars(45), 2);
  assert.equal(getBatteryBars(70), 3);
  assert.equal(getBatteryBars(95), 4);
  assert.equal(getBatteryBars(120), 4);
});

test('buildBarrelClipPathD produces valid flat and curved paths', () => {
  const flat = buildBarrelClipPathD(0);
  assert.equal(flat, 'M 0 0 Q 0.5 0 1 0 Q 1 0.5 1 1 Q 0.5 1 0 1 Q 0 0.5 0 0 Z');

  const curved = buildBarrelClipPathD(62);
  assert.ok(curved.startsWith('M '));
  assert.ok(curved.endsWith(' Z'));
  assert.notEqual(curved, flat);

  const clampedMax = buildBarrelClipPathD(150);
  assert.equal(clampedMax, buildBarrelClipPathD(100));
});

test('applyTemplateToDesign and cloneDesign preserve immutability', () => {
  const original = cloneDesign(DEFAULT_RETRO_DESIGN);
  const template = RETRO_TEMPLATE_PRESETS.find((t) => t.id === 'attitude-sms');
  assert.ok(template);

  const updated = applyTemplateToDesign(original, template);
  assert.equal(updated.name, 'Attitude SMS');
  assert.equal(original.name, 'Classic Orange Nokia');
  assert.ok(updated.text.content.includes('চামুচ দিয়ে চা খান'));
  assert.equal(original.text.content, DEFAULT_BENGALI_SMS);

  updated.background.color1 = '#000000';
  assert.notEqual(original.background.color1, '#000000');
});

test('getExportDimensions calculates standard, high, wallpaper, and custom sizes', () => {
  assert.deepEqual(
    getExportDimensions(
      { format: 'png', scope: 'framed', preset: 'standard', customWidth: 1080, customHeight: 1920, jpgQuality: 0.9 },
      400,
      400,
      true
    ),
    { width: 928, height: 928 }
  );
  assert.deepEqual(
    getExportDimensions(
      { format: 'png', scope: 'screen', preset: 'high', customWidth: 1080, customHeight: 1920, jpgQuality: 0.9 },
      400,
      400,
      true
    ),
    { width: 1200, height: 1200 }
  );
  assert.deepEqual(
    getExportDimensions(
      { format: 'jpeg', scope: 'framed', preset: 'wallpaper', customWidth: 800, customHeight: 800, jpgQuality: 0.9 },
      400,
      400,
      true
    ),
    { width: 1080, height: 1920 }
  );
  assert.deepEqual(
    getExportDimensions(
      { format: 'png', scope: 'screen', preset: 'custom', customWidth: 5000, customHeight: 100, jpgQuality: 0.9 },
      400,
      400,
      false
    ),
    { width: 4096, height: 200 }
  );
});

test('export helpers slugify filenames, format sizes, resolve mime types, and decode data URLs', () => {
  assert.equal(slugifyFileName('Classic Orange Nokia!'), 'classic-orange-nokia');
  assert.equal(slugifyFileName('বাংলা টেক্সট'), 'faiza-retro-sms');
  assert.equal(slugifyFileName('   '), 'faiza-retro-sms');

  assert.equal(getExportMimeType('png'), 'image/png');
  assert.equal(getExportMimeType('jpeg'), 'image/jpeg');

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(1.5 * 1024 * 1024), '1.50 MB');

  const blob = dataUrlToBlob('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(blob.type, 'image/png');
  assert.ok(blob.size > 0);
  assert.throws(() => dataUrlToBlob('not-a-data-url'));
});

