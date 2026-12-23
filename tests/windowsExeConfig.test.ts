import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('package.json explicitly sets main entry to electron/main.cjs', () => {
  const pkg = JSON.parse(read('package.json')) as {
    main?: string;
    scripts?: Record<string, string>;
  };
  assert.equal(pkg.main, 'electron/main.cjs');
  assert.ok(fs.existsSync(path.join(process.cwd(), pkg.main)));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'electron/preload.cjs')));
  assert.equal(pkg.scripts?.['desktop:dev'], 'electron .');
  assert.match(pkg.scripts?.['build:win'] || '', /electron-builder --win nsis portable/);
});

test('electron-builder.yml includes dist, electron, package.json and both win targets', () => {
  const yml = read('electron-builder.yml');
  assert.match(yml, /-\s+dist\/\*\*\/\*/);
  assert.match(yml, /-\s+electron\/\*\*\/\*/);
  assert.match(yml, /-\s+package\.json/);
  assert.match(yml, /target:\s+nsis/);
  assert.match(yml, /target:\s+portable/);
});

test('build-windows-exe workflow uses Node 24.12.0, validates entry file, and checks both EXE artifacts', () => {
  const wf = read('.github/workflows/build-windows-exe.yml');
  assert.match(wf, /node-version:\s*'24\.12\.0'/);
  assert.match(wf, /Validate Electron Entry & Packaging Files/);
  assert.match(wf, /electron\/main\.cjs/);
  assert.match(wf, /electron\/preload\.cjs/);
  assert.match(wf, /electron-builder --win nsis portable --publish never/);
  assert.match(wf, /\*Portable\*\.exe/);
});
