import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autospaceCssValue } from '../src/lib/settings';

test('presets', () => {
	assert.equal(autospaceCssValue('normal', ''), 'normal');
	assert.equal(autospaceCssValue('replace', ''), 'replace');
	assert.equal(autospaceCssValue('ideograph-alpha ideograph-numeric punctuation replace', ''), 'ideograph-alpha ideograph-numeric punctuation replace');
});

test('custom value is validated', () => {
	assert.equal(autospaceCssValue('custom', ' Ideograph-Alpha   REPLACE '), 'ideograph-alpha replace');
	assert.equal(autospaceCssValue('custom', 'normal; color: red'), '');
	assert.equal(autospaceCssValue('custom', ''), '');
});
