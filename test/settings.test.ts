import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autospaceConfig } from '../src/lib/settings';

test('normal', () => {
	assert.deepEqual(autospaceConfig('normal'), { css: 'normal', replace: false });
});

test('replace is emulated on top of normal', () => {
	assert.deepEqual(autospaceConfig('replace'), { css: 'normal', replace: true });
});

test('values saved by older versions fall back to normal', () => {
	assert.deepEqual(autospaceConfig('ideograph-alpha ideograph-numeric punctuation replace'), { css: 'normal', replace: true });
	assert.deepEqual(autospaceConfig('insert'), { css: 'normal', replace: false });
	assert.deepEqual(autospaceConfig('custom'), { css: 'normal', replace: false });
	assert.deepEqual(autospaceConfig(undefined), { css: 'normal', replace: false });
});
