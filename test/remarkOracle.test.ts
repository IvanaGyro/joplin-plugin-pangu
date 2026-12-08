import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from './oracle';

const handWritten = [
	'今天去7-11買了iPhone 15，價格$999。',
	'中文**bold**中文',
	'與**粗體bold**和',
	'中文__bold__中文',
	'中文*em*中文 與 中文_em_中文',
	'中文***strong em***中文',
	'中文~~del~~中文',
	'看[連結link](http://a.com/b_c)說明',
	'看[link](http://a.com "標題title")說明',
	'看[link](<http://a.com/a b>)說明',
	'看[**粗體bold**](http://a.com)說明',
	'圖![圖img](x中文.png)後',
	'看[link][ref]說明\n\n[ref]: https://example.com/中文',
	'用`中文code`寫，用``a`b``寫',
	'看 https://example.com/中文path網址 說明',
	'看<https://example.com>說明',
	'數學$x^2$公式',
	'<span>中文abc</span>中文',
	'# 標題Title',
	'## 標題Title ##',
	'- 列表item一\n- [ ] 任務task\n- [x] 完成done',
	'1. 第一first\n2. 第二second',
	'> 引用quote文字\n> > 巢狀nested引用',
	'| 欄位A | 欄位B |\n|---|---|\n| 值1 | `程式code` |',
	'snake_case中文 和 C++語言',
	'中文\\*abc\\*中文',
	'參考[^1]註腳\n\n[^1]: 註腳note內容',
	'第一行line\n第二行line',
	'硬換行line  \n下一行next',
	'---\ntitle: 測試test\n---\n\n內文text',
	'```js\nconst a = "中文abc";\n```\n\n結束end',
	'~~~\n中文abc\n~~~',
	'    indented中文code\n\n結束end',
	'$$\n中文abc\n$$\n\n結束end',
	'<div>\n中文abc\n</div>\n\n結束end',
	'<!-- 中文abc -->\n\n結束end',
	'- 項目item\n\n  續行text中文\n\n      code中文',
	'中文**bold**,中文',
	'**中文**abc**中文**',
	'中文*斜體italic*中文',
	'Email: test@example.com中文',
];

for (const md of handWritten) {
	test(`remark oracle: ${JSON.stringify(md).slice(0, 60)}`, () => { check(md); });
}

/* Random documents ------------------------------------------------------- */

function rng(seed: number) {
	return () => {
		seed = (seed * 1103515245 + 12345) & 0x7fffffff;
		return seed / 0x7fffffff;
	};
}

const WORDS = ['中文', '測試', '漢字', 'abc', 'iPhone', '15', '3.14', 'v2', '，', '。', '「引號」', '(括號)', '!', '?', '-', '/', '@', '#tag', '#', '%', '&'];
const SEPS = ['', '', '', ' '];

function randomInline(r: () => number, depth = 0): string {
	const pick = <T>(arr: T[]) => arr[Math.floor(r() * arr.length)];
	const n = 1 + Math.floor(r() * 6);
	let s = '';
	for (let i = 0; i < n; i++) {
		const k = r();
		let piece: string;
		if (k < 0.45 || depth > 1) piece = pick(WORDS) + pick(WORDS);
		else if (k < 0.55) piece = `**${randomInline(r, depth + 1).trim() || 'x'}**`;
		else if (k < 0.62) piece = `*${pick(WORDS)}${pick(['中', 'a'])}*`;
		else if (k < 0.67) piece = `~~${pick(WORDS)}字~~`;
		else if (k < 0.75) piece = `[${randomInline(r, depth + 1).trim() || 'x'}](https://example.com/${pick(['a', '中', 'a_b'])})`;
		else if (k < 0.82) piece = `\`${pick(WORDS)}${pick(WORDS)}\``;
		else if (k < 0.86) piece = `$${pick(['x', 'x^2', '\\alpha'])}$`;
		else if (k < 0.9) piece = `https://example.com/${pick(['a', '中文'])}`;
		else if (k < 0.93) piece = `![${pick(WORDS)}](a.png)`;
		else if (k < 0.96) piece = `<b>${pick(WORDS)}</b>`;
		else piece = `\\${pick(['*', '_', '[', '`'])}`;
		s += piece + pick(SEPS);
	}
	return s;
}

function randomDocument(r: () => number): string {
	const prefixes = ['', '', '# ', '- ', '1. ', '> ', '- [ ] ', '| '];
	const lines: string[] = [];
	const count = 1 + Math.floor(r() * 4);
	for (let i = 0; i < count; i++) {
		const prefix = prefixes[Math.floor(r() * prefixes.length)];
		let line = prefix + randomInline(r).trim();
		if (prefix === '| ') line = `${line} |\n|---|\n| ${randomInline(r).trim()} |`;
		lines.push(line);
		lines.push('');
	}
	return lines.join('\n');
}

const DOCS = Number(process.env.ORACLE_DOCS || 3000);
const SEED = Number(process.env.ORACLE_SEED || 20261208);

test(`remark oracle: ${DOCS} random documents (seed ${SEED})`, () => {
	const r = rng(SEED);
	const failures: string[] = [];
	for (let i = 0; i < DOCS; i++) {
		const md = randomDocument(r);
		try {
			check(md);
		} catch (error) {
			failures.push(error.message);
			if (process.env.DUMP_FAILURES) require('fs').appendFileSync(process.env.DUMP_FAILURES, JSON.stringify(md) + '\n');
		}
	}
	assert.equal(failures.length, 0, `${failures.length} failures, first ones:\n\n${failures.slice(0, 5).join('\n\n')}`);
});
