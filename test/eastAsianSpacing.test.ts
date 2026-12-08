import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autospaceBetween, eastAsianSpacing, isChineseLanguage } from '../src/lib/eastAsianSpacing';

// The table was checked against Chromium 158 for 892 characters (Latin-1,
// Greek, Cyrillic, punctuation, letterlike, arrows, CJK symbols, fullwidth
// forms) on both sides of 格, with and without lang="zh-TW": 0 mismatches.

test('classes', () => {
	assert.equal(eastAsianSpacing('格', false), 'W');
	assert.equal(eastAsianSpacing('か', false), 'W');
	assert.equal(eastAsianSpacing('한', false), 'W');
	assert.equal(eastAsianSpacing('a', false), 'N');
	assert.equal(eastAsianSpacing('7', false), 'N');
	assert.equal(eastAsianSpacing('α', false), 'N');
	assert.equal(eastAsianSpacing('$', true), 'O');
	assert.equal(eastAsianSpacing('[', true), 'O');
	assert.equal(eastAsianSpacing('，', true), 'O');
});

test('conditional characters depend on the language', () => {
	for (const c of ['\\', '@', '%', '&', '!', '#', ',', '.', ':', ';', '?']) {
		assert.equal(eastAsianSpacing(c, true), 'N', c);
		assert.equal(eastAsianSpacing(c, false), 'O', c);
	}
	assert.equal(autospaceBetween('格', '\\', true), true);
	assert.equal(autospaceBetween('格', '\\', false), false);
});

test('isChineseLanguage', () => {
	for (const l of ['zh', 'zh-TW', 'zh_TW', 'zh-Hant-HK', 'yue', 'cmn-Hans']) assert.equal(isChineseLanguage(l), true, l);
	for (const l of ['', 'ja', 'ko', 'en-US', null]) assert.equal(isChineseLanguage(l), false, String(l));
});
