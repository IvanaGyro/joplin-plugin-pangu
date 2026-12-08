import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spaceMarkdown } from '../src/lib/markdownSpacing';

const cases: [string, string, string][] = [
	['plain text', '今天去7-11買了iPhone 15', '今天去 7-11 買了 iPhone 15'],
	['space goes outside bold', '中文**bold**中文', '中文 **bold** 中文'],
	['bold content is spaced, markers untouched', '與**粗體bold**和', '與**粗體 bold** 和'],
	['strikethrough', '中文~~del~~中文', '中文 ~~del~~ 中文'],
	['link text spaced, destination untouched', '看[連結link](http://a.com/b_c)說明', '看[連結 link](http://a.com/b_c) 說明'],
	['space outside link', '看[link](http://a.com)說明', '看 [link](http://a.com) 說明'],
	['image', '圖![圖img](x中文.png)後', '圖![圖 img](x中文.png) 後'],
	['reference link', '看[link][ref]說明', '看 [link][ref] 說明'],
	['inline code untouched, spaced around', '用`中文code`寫', '用 `中文code` 寫'],
	['bare URL untouched', '看https://example.com/中文path網址', '看 https://example.com/中文path網址'],
	['autolink', '看<https://example.com>說明', '看 <https://example.com> 說明'],
	['inline math', '數學$x^2$公式', '數學 $x^2$ 公式'],
	['price-like dollars are left alone', '價格$999。看到$100', '價格 $999。看到$100'],
	['html tags are barriers', '<span>中文abc</span>中文', '<span>中文 abc</span>中文'],
	['heading', '# 標題Title', '# 標題 Title'],
	['list and task', '- [ ] 任務task', '- [ ] 任務 task'],
	['blockquote', '> 引用quote文字', '> 引用 quote 文字'],
	['table', '| 欄位A | 值1 |', '| 欄位 A | 值 1 |'],
	['snake_case is not emphasis', 'snake_case中文', 'snake_case 中文'],
	['escaped characters', '中文\\*abc', '中文 \\*abc'],
	['footnote', '參考[^1]註腳', '參考 [^1] 註腳'],
	['ASCII only line untouched', 'a*b = c **x**', 'a*b = c **x**'],
	['idempotent', '中文 **bold** 中文', '中文 **bold** 中文'],
];

for (const [name, input, expected] of cases) {
	test(name, () => {
		assert.equal(spaceMarkdown(input), expected);
	});
}

test('inline code spacing can be turned off', () => {
	assert.equal(spaceMarkdown('用`code`寫', { spaceAroundInlineCode: false }), '用`code`寫');
});

test('code blocks, front matter, math blocks and HTML blocks are untouched', () => {
	const input = [
		'---',
		'title: 測試test',
		'---',
		'',
		'```js',
		'const a = "中文abc";',
		'```',
		'',
		'~~~',
		'中文abc',
		'~~~',
		'',
		'$$',
		'中文abc',
		'$$',
		'',
		'<pre>',
		'中文abc',
		'</pre>',
		'',
		'<!--',
		'中文abc',
		'-->',
		'',
		'    indented中文code',
		'',
		'[ref]: https://example.com/中文',
		'結束end',
	].join('\n');
	const expected = input.replace('結束end', '結束 end');
	assert.equal(spaceMarkdown(input), expected);
});

test('indented list continuation is spaced', () => {
	assert.equal(spaceMarkdown('- 項目\n\n    續行text中文'), '- 項目\n\n    續行 text 中文');
});

test('CRLF line endings are preserved', () => {
	assert.equal(spaceMarkdown('中文abc\r\n中文def\r\n'), '中文 abc\r\n中文 def\r\n');
});
