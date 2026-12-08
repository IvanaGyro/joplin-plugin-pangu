// Uses unified + remark-parse (with remark-gfm and remark-math) as an
// independent Markdown parser to check spaceMarkdown():
//
// 1. Structure is preserved: the MDAST before and after has the same nodes,
//    and everything other than text (code, inline code, math, URLs, HTML...)
//    is byte-identical. Text only differs by whitespace.
// 2. Spacing is complete: no CJK character touches an ASCII letter/digit
//    without a space, including across emphasis/link boundaries and next to
//    inline code / math.
// 3. Idempotence: running it twice changes nothing more.

import assert from 'node:assert/strict';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkFrontmatter from 'remark-frontmatter';
import { spaceMarkdown } from '../src/lib/markdownSpacing';

/* eslint-disable @typescript-eslint/no-explicit-any -- MDAST nodes */
type Node = any;

const processor = unified().use(remarkParse).use(remarkFrontmatter).use(remarkGfm).use(remarkMath);
const parse = (md: string): Node => processor.parse(md);

const CJK = /[⺀-⿟぀-ㄯ㈀-䶿一-鿿豈-﫿]/;
const ALNUM = /[A-Za-z0-9]/;

/** Literal autolinks (`https://...` in text) depend on the surrounding characters in GFM, so treat them as text. */
function isLiteralAutolink(node: Node): boolean {
	if (node.type !== 'link' || node.children.length !== 1 || node.children[0].type !== 'text') return false;
	const text = node.children[0].value;
	return node.url === text || node.url === `mailto:${text}` || node.url === `http://${text}`;
}

/** Structure with positions removed, literal autolinks flattened, text whitespace removed. */
function skeleton(node: Node): Node {
	const out: Node = {};
	for (const [key, value] of Object.entries(node)) {
		if (key === 'position' || key === 'children') continue;
		out[key] = value;
	}
	if (node.type === 'text') out.value = node.value.replace(/\s+/g, '');
	if (node.type === 'image') out.alt = (node.alt ?? '').replace(/\s+/g, '');
	if (node.children) {
		const children: Node[] = [];
		for (const child of node.children) {
			const c = isLiteralAutolink(child) ? { type: 'text', value: child.children[0].value.replace(/\s+/g, '') } : skeleton(child);
			const prev = children[children.length - 1];
			if (c.type === 'text' && prev && prev.type === 'text') prev.value += c.value;
			else if (!(c.type === 'text' && c.value === '')) children.push(c);
		}
		out.children = children;
	}
	return out;
}

type Unit = { kind: 'char'; ch: string } | { kind: 'atom'; left: string; right: string } | { kind: 'barrier' };

/** Flattens phrasing content into visible characters; emphasis/link markup is transparent. */
function flatten(node: Node, units: Unit[]) {
	switch (node.type) {
		case 'text': {
			// URLs are never modified by design (GFM and Joplin's linkify disagree on
			// where they start and end), so treat URL-like text as one unit.
			// Same for `$...$` that some parser could read as math.
			const parts = (node.value as string).split(/((?:https?|ftp|file|joplin):\/\/[^\s<]+|\$[^$]+\$)/);
			parts.forEach((part, index) => {
				// A URL at the very end of a text node may have been cut short by markup
				// that GFM parses inside it (`[http://e*測*`): spaceMarkdown() protects the
				// whole URL-like string, so its right edge is not checked.
				const cut = index === parts.length - 2 && parts[parts.length - 1] === '';
				if (index % 2) units.push({ kind: 'atom', left: part[0], right: cut ? '' : Array.from(part).pop() });
				else for (const ch of part) units.push({ kind: 'char', ch });
			});
			return;
		}
		case 'inlineCode':
		case 'inlineMath':
		case 'footnoteReference':
			units.push({ kind: 'atom', left: 'A', right: 'A' });
			return;
		case 'image': {
			const alt = Array.from(String(node.alt || 'A'));
			units.push({ kind: 'atom', left: alt[0], right: alt[alt.length - 1] });
			return;
		}
		case 'link':
			if (isLiteralAutolink(node)) { units.push({ kind: 'atom', left: 'A', right: 'A' }); return; }
			break;
		case 'html':
		case 'break':
			units.push({ kind: 'barrier' });
			return;
	}
	if (node.children) for (const child of node.children) flatten(child, units);
}

const PHRASING_PARENTS = new Set(['paragraph', 'heading', 'tableCell']);

/** Returns descriptions of CJK/alnum pairs that touch without a space. */
function missingSpaces(tree: Node): string[] {
	const problems: string[] = [];
	const visit = (node: Node) => {
		if (PHRASING_PARENTS.has(node.type)) {
			const units: Unit[] = [];
			for (const child of node.children) flatten(child, units);
			for (let i = 1; i < units.length; i++) {
				const a = units[i - 1];
				const b = units[i];
				if (a.kind === 'barrier' || b.kind === 'barrier') continue;
				// Inside a run of plain text pangu is the reference, only check boundaries
				// that involve an atom, or CJK/alnum pairs pangu always spaces.
				const x = a.kind === 'char' ? a.ch : a.right;
				const y = b.kind === 'char' ? b.ch : b.left;
				if ((CJK.test(x) && ALNUM.test(y)) || (ALNUM.test(x) && CJK.test(y))) {
					problems.push(`${x}|${y}`);
				}
			}
			return;
		}
		if (node.children) node.children.forEach(visit);
	};
	visit(tree);
	return problems;
}

export function check(input: string) {
	const fallbackLines: string[] = [];
	const output = spaceMarkdown(input, { onFallback: line => fallbackLines.push(line) });
	const before = parse(input);
	const after = parse(output);

	assert.deepEqual(skeleton(after), skeleton(before), `structure changed\n--- input\n${input}\n--- output\n${output}`);
	// Where adding a space would change the structure, spaceMarkdown() keeps the
	// line as it is (conservatively); missing spaces are expected there.
	if (!fallbackLines.length) assert.deepEqual(missingSpaces(after), [], `missing spaces\n--- input\n${input}\n--- output\n${output}`);
	assert.equal(spaceMarkdown(output), output, `not idempotent\n--- input\n${input}\n--- output\n${output}`);
	return output;
}

