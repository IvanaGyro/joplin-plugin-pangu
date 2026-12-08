import { Segment, joinSegments, spaceSegments } from './spacingCore';

export interface MarkdownSpacingOptions {
	/** Insert a space between CJK and `inline code`. Default: true. */
	spaceAroundInlineCode?: boolean;
}

/**
 * Adds pangu spacing to a Markdown document while leaving Markdown syntax
 * alone: front matter, fenced / indented code, math blocks, HTML blocks,
 * inline code, URLs, link destinations, HTML tags and emphasis markers are
 * never modified, and spaces are placed outside of markup
 * (`中文**bold**` -> `中文 **bold**`).
 */
export function spaceMarkdown(markdown: string, options: MarkdownSpacingOptions = {}): string {
	const opts: Required<MarkdownSpacingOptions> = { spaceAroundInlineCode: true, ...options };
	const lines = markdown.split('\n');
	const out: string[] = [];

	let fence: { char: string; length: number } | null = null;
	let inMathBlock = false;
	let inHtmlComment = false;
	let htmlBlockEnd: RegExp | null = null;
	let inFrontMatter = false;
	let inIndentedCode = false;
	let inList = false;
	let prevBlank = true;

	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		// Keep CR of CRLF files untouched.
		const cr = raw.endsWith('\r') ? '\r' : '';
		const line = cr ? raw.slice(0, -1) : raw;
		const keep = () => { out.push(raw); };

		if (i === 0 && line === '---') { inFrontMatter = true; keep(); continue; }
		if (inFrontMatter) {
			if (line === '---' || line === '...') inFrontMatter = false;
			keep();
			continue;
		}

		if (fence) {
			const m = line.match(/^[\s>]*(`{3,}|~{3,})\s*$/);
			if (m && m[1][0] === fence.char && m[1].length >= fence.length) fence = null;
			keep();
			continue;
		}
		const fenceOpen = line.match(/^[\s>]*(?:(?:[-*+]|\d{1,9}[.)])\s+)?(`{3,}|~{3,})/);
		if (fenceOpen && !(fenceOpen[1][0] === '`' && line.slice(fenceOpen.index + fenceOpen[0].length).includes('`'))) {
			fence = { char: fenceOpen[1][0], length: fenceOpen[1].length };
			keep();
			prevBlank = false;
			continue;
		}

		if (inMathBlock) {
			if (line.includes('$$')) inMathBlock = false;
			keep();
			continue;
		}
		const mathOpen = line.match(/^[\s>]*\$\$/);
		if (mathOpen) {
			const rest = line.slice(mathOpen[0].length);
			if (!rest.includes('$$')) inMathBlock = true;
			keep();
			prevBlank = false;
			continue;
		}

		if (inHtmlComment) {
			if (line.includes('-->')) inHtmlComment = false;
			keep();
			continue;
		}
		if (htmlBlockEnd) {
			if (htmlBlockEnd.test(line)) htmlBlockEnd = null;
			keep();
			continue;
		}
		const rawHtml = line.match(/^\s{0,3}<(pre|script|style|textarea)\b/i);
		if (rawHtml) {
			const end = new RegExp(`</${rawHtml[1]}>`, 'i');
			if (!end.test(line)) htmlBlockEnd = end;
			keep();
			prevBlank = false;
			continue;
		}
		if (/^\s{0,3}<!--/.test(line) && !line.includes('-->')) {
			inHtmlComment = true;
			keep();
			continue;
		}

		const blank = line.trim() === '';
		if (blank) {
			keep();
			prevBlank = true;
			continue;
		}

		const indent = (line.match(/^[ \t]*/)[0]).replace(/\t/g, '    ').length;
		const isListItem = /^\s*(?:[-*+]|\d{1,9}[.)])(?:\s|$)/.test(line);
		if (indent >= 4 && !inList && (prevBlank || inIndentedCode)) {
			inIndentedCode = true;
			keep();
			prevBlank = false;
			continue;
		}
		inIndentedCode = false;
		if (isListItem) inList = true;
		else if (indent === 0 && prevBlank && !/^>/.test(line)) inList = false;
		prevBlank = false;

		// Link reference definition: `[id]: https://...`
		if (/^\s{0,3}\[[^\]]+\]:\s*\S/.test(line) && !/^\s{0,3}\[\^/.test(line)) { keep(); continue; }

		out.push(spaceMarkdownLine(line, opts) + cr);
	}

	return out.join('\n');
}

const LINE_PREFIX = /^(\s*(?:>\s?)*\s*(?:(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?)?(?:#{1,6}\s+)?)/;

function spaceMarkdownLine(line: string, opts: Required<MarkdownSpacingOptions>): string {
	const prefix = line.match(LINE_PREFIX)[1];
	const body = line.slice(prefix.length);
	if (!/[⺀-⿟぀-ㄯ㈀-䶿一-鿿豈-﫿]/.test(body)) return line;
	return prefix + joinSegments(spaceSegments(tokenizeInline(body, opts)));
}

const PUNCT = /[!-/:-@[-`{-~ -⁯　-〿＀-￯]/;
const isWs = (c: string) => c === '' || /\s/.test(c);
const isPunct = (c: string) => c !== '' && PUNCT.test(c);
const isAlnum = (c: string) => /[A-Za-z0-9]/.test(c);

const URL_RE = /(?:https?|ftp|file|joplin|mailto):(?:\/\/)?[^\s<>"'`()[\]{}]+/y;
const URL_TRAIL = /[.,;:!?'"。，、；：！？」』）】]+$/;
const AUTOLINK_RE = /<(?:[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*|[^\s<>@]+@[^\s<>@]+)>/y;
const HTML_RE = /<!--[\s\S]*?-->|<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>/y;
const ENTITY_RE = /&(?:#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]{1,31});/y;
const FOOTNOTE_RE = /\[\^[^\]\s]+\]/y;
const LINK_DEST_RE = /\]\((?:<[^>\n]*>|(?:[^()\s]|\((?:[^()\s])*\))*)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/y;
const LINK_REF_RE = /\]\[[^\]]*\]/y;

function stickyMatch(re: RegExp, s: string, pos: number): string | null {
	re.lastIndex = pos;
	const m = re.exec(s);
	return m ? m[0] : null;
}

interface Delim {
	index: number; // index in segments
	char: string;
	canOpen: boolean;
	canClose: boolean;
}

/** Splits one line of inline Markdown into segments. */
export function tokenizeInline(s: string, opts: Required<MarkdownSpacingOptions>): Segment[] {
	const segs: Segment[] = [];
	let text = '';
	const flush = () => { if (text) { segs.push({ kind: 'text', text }); text = ''; } };
	const push = (seg: Segment) => { flush(); segs.push(seg); };

	// Pending link closers: position in `s` of a `]` that closes a link -> length of `](...)`.
	const linkClosers = new Map<number, number>();
	const delims: Delim[] = [];

	let i = 0;
	while (i < s.length) {
		const c = s[i];
		let m: string | null;

		if (linkClosers.has(i)) {
			const len = linkClosers.get(i);
			linkClosers.delete(i);
			push({ kind: 'close', text: s.slice(i, i + len) });
			i += len;
			continue;
		}

		if (c === '\\' && i + 1 < s.length && /[!-/:-@[-`{-~]/.test(s[i + 1])) {
			push({ kind: 'opaque', text: s.slice(i, i + 2), rep: s[i + 1] });
			i += 2;
			continue;
		}

		if (c === '`') {
			let n = 1;
			while (s[i + n] === '`') n++;
			const ticks = '`'.repeat(n);
			let j = i + n;
			let end = -1;
			while ((j = s.indexOf(ticks, j)) >= 0) {
				if (s[j + n] !== '`' && s[j - 1] !== '`') { end = j; break; }
				while (s[j] === '`') j++;
			}
			if (end >= 0) {
				const code = s.slice(i, end + n);
				push(opts.spaceAroundInlineCode ? { kind: 'opaque', text: code, rep: 'A' } : { kind: 'hard', text: code });
				i = end + n;
			} else {
				push({ kind: 'hard', text: ticks });
				i += n;
			}
			continue;
		}

		if (c === '$') {
			const math = matchInlineMath(s, i);
			if (math) {
				push({ kind: 'opaque', text: math, rep: 'A' });
				i += math.length;
				continue;
			}
		}

		if (c === '<') {
			if ((m = stickyMatch(AUTOLINK_RE, s, i))) { push({ kind: 'opaque', text: m, rep: 'A' }); i += m.length; continue; }
			if ((m = stickyMatch(HTML_RE, s, i))) { push({ kind: 'hard', text: m }); i += m.length; continue; }
		}

		if (c === '&' && (m = stickyMatch(ENTITY_RE, s, i))) { push({ kind: 'hard', text: m }); i += m.length; continue; }

		if (c === '|') { push({ kind: 'hard', text: '|' }); i++; continue; }

		if (c === '[' || (c === '!' && s[i + 1] === '[')) {
			if (c === '[' && (m = stickyMatch(FOOTNOTE_RE, s, i))) { push({ kind: 'opaque', text: m, rep: 'A' }); i += m.length; continue; }
			const open = c === '!' ? i + 1 : i;
			const close = findLinkClose(s, open);
			if (close) {
				linkClosers.set(close.index, close.length);
				push({ kind: 'open', text: s.slice(i, open + 1) });
				i = open + 1;
				continue;
			}
		}

		if (/[a-z]/i.test(c) && (i === 0 || !/[A-Za-z0-9]/.test(s[i - 1])) && (m = stickyMatch(URL_RE, s, i))) {
			const trail = m.match(URL_TRAIL);
			const url = trail ? m.slice(0, m.length - trail[0].length) : m;
			if (url.includes(':') && url.length > url.indexOf(':') + 1) {
				push({ kind: 'opaque', text: url, rep: 'A' });
				i += url.length;
				continue;
			}
		}

		if (c === '*' || c === '_' || c === '~' || c === '=' || c === '+') {
			let n = 1;
			while (s[i + n] === c) n++;
			const minLen = (c === '*' || c === '_') ? 1 : 2;
			if (n >= minLen) {
				const before = i > 0 ? s[i - 1] : '';
				const after = s[i + n] ?? '';
				const leftFlanking = !isWs(after) && (!isPunct(after) || isWs(before) || isPunct(before));
				const rightFlanking = !isWs(before) && (!isPunct(before) || isWs(after) || isPunct(after));
				let canOpen = leftFlanking;
				let canClose = rightFlanking;
				if (c === '_' && isAlnum(before) && isAlnum(after)) { canOpen = false; canClose = false; }
				if (canOpen || canClose) {
					flush();
					delims.push({ index: segs.length, char: c, canOpen, canClose });
					segs.push({ kind: 'open', text: s.slice(i, i + n) });
					i += n;
					continue;
				}
			}
			text += s.slice(i, i + n);
			i += n;
			continue;
		}

		text += c;
		i++;
	}
	flush();

	resolveDelimiters(segs, delims);
	return mergeText(segs);
}

/** Pairs emphasis delimiters; unmatched ones become plain text. */
function resolveDelimiters(segs: Segment[], delims: Delim[]) {
	const stack: Delim[] = [];
	for (const d of delims) {
		const openerIdx = d.canClose ? findLastIndex(stack, o => o.char === d.char) : -1;
		if (openerIdx >= 0) {
			const opener = stack[openerIdx];
			stack.splice(openerIdx);
			segs[opener.index].kind = 'open';
			segs[d.index].kind = 'close';
		} else if (d.canOpen) {
			stack.push(d);
			segs[d.index].kind = 'text'; // provisional, becomes 'open' when matched
		} else {
			segs[d.index].kind = 'text';
		}
	}
}

function findLastIndex<T>(arr: T[], pred: (v: T)=> boolean): number {
	for (let i = arr.length - 1; i >= 0; i--) if (pred(arr[i])) return i;
	return -1;
}

function mergeText(segs: Segment[]): Segment[] {
	const out: Segment[] = [];
	for (const seg of segs) {
		const prev = out[out.length - 1];
		if (seg.kind === 'text' && prev && prev.kind === 'text') prev.text += seg.text;
		else out.push({ ...seg });
	}
	return out;
}

/** Finds the `]` closing the link text that starts at `[` (position `open`). */
function findLinkClose(s: string, open: number): { index: number; length: number } | null {
	let depth = 0;
	for (let j = open; j < s.length; j++) {
		const ch = s[j];
		if (ch === '\\') { j++; continue; }
		if (ch === '`') {
			const end = s.indexOf('`', j + 1);
			if (end < 0) return null;
			j = end;
			continue;
		}
		if (ch === '[') depth++;
		else if (ch === ']') {
			depth--;
			if (depth === 0) {
				const m = stickyMatch(LINK_DEST_RE, s, j) || stickyMatch(LINK_REF_RE, s, j);
				return m ? { index: j, length: m.length } : null;
			}
		}
	}
	return null;
}

/** `$x$` style inline math (markdown-it-katex rules: no space inside the delimiters, no digit right after). */
function matchInlineMath(s: string, i: number): string | null {
	if (s[i + 1] === '$') {
		const end = s.indexOf('$$', i + 2);
		return end > i + 2 ? s.slice(i, end + 2) : null;
	}
	if (i + 1 >= s.length || /\s/.test(s[i + 1])) return null;
	let j = i + 1;
	while ((j = s.indexOf('$', j)) >= 0) {
		if (s[j - 1] !== '\\' && !/\s/.test(s[j - 1]) && !/\d/.test(s[j + 1] ?? '')) return s.slice(i, j + 1);
		j++;
	}
	return null;
}
