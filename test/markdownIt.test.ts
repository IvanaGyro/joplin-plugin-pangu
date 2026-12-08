import { test } from 'node:test';
import assert from 'node:assert/strict';
import MarkdownIt from 'markdown-it';
import contentScript from '../src/contentScripts/markdownIt';

function render(md: string, settings: Record<string, unknown>, bodyOnly = false): string {
	const markdownIt = new MarkdownIt({ linkify: true, html: true }) // same as Joplin;
	markdownIt.use(contentScript({ contentScriptId: 'x' }).plugin, { bodyOnly, settingValue: (key: string) => settings[key] });
	return markdownIt.render(md).trim();
}

test('css normal: style on top-level blocks, text untouched', () => {
	assert.equal(render('中文 abc', { renderMode: 'css', cssAutospace: 'normal' }), '<p style="text-autospace: normal;">中文 abc</p>');
});

test('css replace: spaces between CJK and letters/digits are removed, normal is emitted', () => {
	const cases: [string, string][] = [
		['中文 abc 中文', '中文abc中文'],
		['數字 123 個', '數字123個'],
		['かな abc 한글 abc', 'かなabc한글abc'],
		['希臘 αβγ', '希臘αβγ'],
		['中文 **bold** 中文', '中文<strong>bold</strong>中文'],
		['看 [link](http://a.com) 說明', '看<a href="http://a.com">link</a>說明'],
		['用 `code` 寫', '用<code>code</code>寫'],
		// No autospace next to symbols or punctuation, so those spaces stay
		['價格 $100', '價格 $100'],
		['中文 @abc', '中文 @abc'],
		['中文， abc', '中文， abc'],
		['abc def', 'abc def'],
		['中文 中文', '中文 中文'],
		// Barriers
		['中文 <b>abc</b>', '中文 <b>abc</b>'],
		['中文 ![img](a.png)', '中文 <img src="a.png" alt="img">'],
		['中文  \nabc', '中文<br>\nabc'],
	];
	for (const [md, html] of cases) {
		assert.equal(render(md, { renderMode: 'css', cssAutospace: 'replace' }), `<p style="text-autospace: normal;">${html}</p>`, md);
	}
});

test('css replace: code blocks are left alone', () => {
	assert.equal(render('```\n中文 abc\n```', { renderMode: 'css', cssAutospace: 'replace' }), '<pre><code>中文 abc\n</code></pre>');
});

test('pangu mode inserts spaces outside of markup', () => {
	assert.equal(
		render('中文**bold**中文，`code`與[連結link](http://a.com)看 https://example.com/abc網址', { renderMode: 'pangu', spaceAroundInlineCode: true }),
		'<p>中文 <strong>bold</strong> 中文，<code>code</code> 與<a href="http://a.com">連結 link</a> 看 <a href="https://example.com/abc%E7%B6%B2%E5%9D%80">https://example.com/abc網址</a></p>',
	);
});

test('the Rich Text editor (bodyOnly) is never modified', () => {
	for (const settings of [{ renderMode: 'pangu' }, { renderMode: 'css', cssAutospace: 'replace' }]) {
		assert.equal(render('中文 abc中文', settings, true), '<p>中文 abc中文</p>');
	}
});

test('off', () => {
	assert.equal(render('中文abc', { renderMode: 'off' }), '<p>中文abc</p>');
});
