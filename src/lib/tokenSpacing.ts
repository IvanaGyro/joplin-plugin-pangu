import { Segment, planSpacing } from './spacingCore';

/* eslint-disable @typescript-eslint/no-explicit-any -- markdown-it tokens */
type Token = any;

export interface TokenSpacingOptions {
	spaceAroundInlineCode: boolean;
}

/**
 * Applies pangu spacing to the children of a markdown-it `inline` token.
 * Only the content of `text` tokens is modified; inserted spaces become new
 * `text` tokens placed outside of emphasis / link markup. Returns the new
 * children array.
 */
export function spaceInlineChildren(children: Token[], createTextToken: (content: string)=> Token, opts: TokenSpacingOptions): Token[] {
	const segments: Segment[] = [];
	let autolinkDepth = 0;

	for (const tok of children) {
		let seg: Segment;
		if (autolinkDepth > 0) {
			// Inside a linkified / autolinked URL: never touch the displayed URL.
			if (tok.type === 'link_close') {
				autolinkDepth--;
				seg = { kind: 'close', text: '' };
			} else {
				seg = { kind: 'opaque', text: '', rep: 'A' };
			}
		} else if (tok.type === 'text') {
			seg = { kind: 'text', text: tok.content };
		} else if (tok.type === 'code_inline') {
			seg = opts.spaceAroundInlineCode ? { kind: 'opaque', text: '', rep: 'A' } : { kind: 'hard', text: '' };
		} else if (tok.type === 'math_inline' || tok.type === 'image' || tok.type === 'footnote_ref') {
			seg = { kind: 'opaque', text: '', rep: 'A' };
		} else if (tok.type === 'link_open' && (tok.markup === 'linkify' || tok.markup === 'autolink')) {
			autolinkDepth++;
			seg = { kind: 'open', text: '' };
		} else if (tok.nesting === 1) {
			seg = { kind: 'open', text: '' };
		} else if (tok.nesting === -1) {
			seg = { kind: 'close', text: '' };
		} else {
			// softbreak, hardbreak, html_inline, unknown plugin tokens...
			seg = { kind: 'hard', text: '' };
		}
		segments.push(seg);
	}

	const plan = planSpacing(segments);

	const result: Token[] = [];
	let k = 0;
	for (let i = 0; i < children.length; i++) {
		while (k < plan.insertBefore.length && plan.insertBefore[k] === i) {
			result.push(createTextToken(' '));
			k++;
		}
		const tok = children[i];
		if (segments[i].kind === 'text') tok.content = plan.segments[i].text;
		result.push(tok);
	}
	return result;
}

/* ------------------------------------------------------------------------ */
/* `text-autospace: replace` emulation                                      */
/* ------------------------------------------------------------------------ */

const IDEOGRAPH = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}\p{Script=Hangul}]/u;
const LETTER = /\p{L}/u;
const DIGIT = /\p{Nd}/u;

export interface AutospaceReplaceOptions {
	/** Spaces between ideographs and letters (`ideograph-alpha`). */
	alpha: boolean;
	/** Spaces between ideographs and digits (`ideograph-numeric`). */
	numeric: boolean;
}

function autospaceApplies(a: string, b: string, opts: AutospaceReplaceOptions): boolean {
	const other = (c: string) => !IDEOGRAPH.test(c) && ((opts.alpha && LETTER.test(c)) || (opts.numeric && DIGIT.test(c)));
	return (IDEOGRAPH.test(a) && other(b)) || (other(a) && IDEOGRAPH.test(b));
}

type Unit = { tok: number; pos: number; ch: string } | { barrier: true } | { marker: true };

/**
 * Emulates `text-autospace: replace`, which no browser implements yet: removes
 * the U+0020 spaces that sit exactly where `text-autospace: normal` adds its
 * own (narrower) gap, i.e. between an ideograph and a letter / digit. Works
 * across emphasis, links and inline code, like the browser does; line breaks,
 * HTML, images and math stop it.
 */
export function removeAutospacedSpaces(children: Token[], opts: AutospaceReplaceOptions) {
	const units: Unit[] = [];
	children.forEach((tok, index) => {
		if (tok.type === 'text') {
			let pos = 0;
			for (const ch of tok.content as string) {
				units.push({ tok: index, pos, ch });
				pos += ch.length;
			}
		} else if (tok.type === 'code_inline') {
			const chars = Array.from(tok.content as string);
			if (!chars.length) { units.push({ barrier: true }); return; }
			units.push({ tok: -1, pos: 0, ch: chars[0] });
			if (chars.length > 1) units.push({ tok: -1, pos: 0, ch: chars[chars.length - 1] });
		} else if (tok.nesting !== 0 && tok.type !== 'image') {
			units.push({ marker: true });
		} else {
			units.push({ barrier: true });
		}
	});

	const visible = (i: number, step: 1 | -1): string | null => {
		for (let k = i; k >= 0 && k < units.length; k += step) {
			const u = units[k];
			if ('barrier' in u) return null;
			if ('marker' in u) continue;
			return u.ch;
		}
		return null;
	};

	const removals = new Map<number, Set<number>>(); // token index -> positions to remove
	for (let i = 0; i < units.length; i++) {
		const u = units[i];
		if (!('ch' in u) || u.ch !== ' ' || u.tok < 0) continue;
		let end = i;
		while (end + 1 < units.length) {
			const n = units[end + 1];
			if ('ch' in n && n.ch === ' ' && n.tok >= 0) end++;
			else break;
		}
		const before = visible(i - 1, -1);
		const after = visible(end + 1, 1);
		if (before && after && autospaceApplies(before, after, opts)) {
			for (let k = i; k <= end; k++) {
				const s = units[k] as { tok: number; pos: number };
				if (!removals.has(s.tok)) removals.set(s.tok, new Set());
				removals.get(s.tok).add(s.pos);
			}
		}
		i = end;
	}

	for (const [index, positions] of removals) {
		const tok = children[index];
		let out = '';
		for (let p = 0; p < tok.content.length; p++) if (!positions.has(p)) out += tok.content[p];
		tok.content = out;
	}
}
