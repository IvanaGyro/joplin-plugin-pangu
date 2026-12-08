import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyChanges, diffText } from '../src/lib/textDiff';
import { spaceMarkdown } from '../src/lib/markdownSpacing';

const samples = [
	['中文abc中文', '中文 abc 中文'],
	['a  b', 'a b'],
	['hello world', 'hello there world'],
	['', 'abc'],
	['abc', ''],
	['same', 'same'],
	['中文（ abc ）', '中文（abc）'],
];

for (const [a, b] of samples) {
	test(`diff ${JSON.stringify(a)} -> ${JSON.stringify(b)}`, () => {
		assert.equal(applyChanges(a, diffText(a, b)), b);
	});
}

test('pangu output becomes small insertions', () => {
	const before = '今天去7-11買了iPhone，看**粗體bold**和[連結link](http://a.com)';
	const after = spaceMarkdown(before);
	const changes = diffText(before, after);
	assert.ok(changes.every(c => c.from === c.to && c.insert === ' '));
	assert.equal(applyChanges(before, changes), after);
});
