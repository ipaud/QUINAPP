import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faviconSvg, iconSvg, logoSvg } from '../apps/api/src/lib/brand.mjs';

// Generated from brand.mjs; fail if someone edits one side only.
for (const [file, svg] of [
  ['apps/web/brand/logo.svg', logoSvg()],
  ['apps/web/brand/logo-blanc.svg', logoSvg('#ffffff')],
  ['apps/web/brand/favicon.svg', faviconSvg()],
  ['build/icon-source.svg', iconSvg()],
]) {
  const onDisk = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  assert.equal(onDisk, svg, `${file} out of sync: run node scripts/brand-assets.mjs`);
}

console.log('unit-brand passed');
