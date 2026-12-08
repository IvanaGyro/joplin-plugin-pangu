import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from '@codemirror/state';
import { ensureSyntaxTree } from '@codemirror/language';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { findAutospaceGaps } from '../src/lib/editorAutospace';

/** Shows where the editor puts the gaps, as `␣`. */
function gaps(doc: string, isChinese = true): string {
	const state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] });
	ensureSyntaxTree(state, doc.length, 5000);
	let out = doc;
	const found = findAutospaceGaps(state, [{ from: 0, to: doc.length }], isChinese).sort((a, b) => b.from - a.from);
	for (const g of found) out = g.side === 'end' ? `${out.slice(0, g.to)}␣${out.slice(g.to)}` : `${out.slice(0, g.from)}␣${out.slice(g.from)}`;
	return out;
}

test('plain text: like text-autospace: normal', () => {
	assert.equal(gaps('中文abc測試123'), '中文␣abc␣測試␣123');
	assert.equal(gaps('中文 abc'), '中文 abc'); // a real space: no gap on top of it
	assert.equal(gaps('100 %中文'), '100 %␣中文'); // % is conditional: narrow in Chinese text
	assert.equal(gaps('100 %中文', false), '100 %中文');
});

test('Markdown marks are looked through; the gap goes outside of them', () => {
	assert.equal(gaps('我**123**哈哈'), '我␣**123**␣哈哈');
	assert.equal(gaps('中文~~abc~~'), '中文␣~~abc~~');
	assert.equal(gaps('中文`code`中文'), '中文␣`code`␣中文');
	assert.equal(gaps('[中文](http://x "t")abc'), '[中文](http://x "t")␣abc');
	assert.equal(gaps('中文<https://e.com>中文'), '中文␣<https://e.com>␣中文');
	assert.equal(gaps('# 中文abc'), '# 中文␣abc');
});

test('escapes: the backslash is a mark, the conditional characters follow lang', () => {
	assert.equal(gaps('價格\\\\[$100'), '價格␣\\\\[$100');
	assert.equal(gaps('價格\\\\[$100', false), '價格\\\\[$100');
	assert.equal(gaps('中文@abc'), '中文␣@abc');
	assert.equal(gaps('中文@abc', false), '中文@abc');
});

test('no gap across HTML, images or inside code blocks', () => {
	assert.equal(gaps('中文<b>abc</b>'), '中文<b>abc</b>');
	assert.equal(gaps('中文![i](x)abc'), '中文![i](x)abc');
	assert.equal(gaps('```\n中文abc\n```'), '```\n中文abc\n```');
	assert.equal(gaps('    中文abc'), '    中文abc');
	assert.equal(gaps('| 中文a | b中 |\n| - | - |'), '| 中文␣a | b␣中 |\n| - | - |');
});

test('only the requested lines', () => {
	const doc = '中文abc\n中文abc\n中文abc';
	const state = EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] });
	ensureSyntaxTree(state, doc.length, 5000);
	assert.deepEqual(findAutospaceGaps(state, [{ from: 7, to: 9 }], true), [{ from: 7, to: 8, side: 'end' }]);
});
