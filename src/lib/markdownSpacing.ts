import { Segment, joinSegments, spaceSegments } from './spacingCore';

export interface MarkdownSpacingOptions {
	/** Insert a space between CJK and `inline code`. Default: true. */
	spaceAroundInlineCode?: boolean;
	/**
	 * Called for lines where full spacing would have changed the Markdown
	 * structure, so more conservative spacing (or none) was used.
	 */
	onFallback?: (line: string)=> void;
}

/**
 * Adds pangu spacing to a Markdown document while leaving Markdown syntax
 * alone: front matter, fenced / indented code, math blocks, HTML blocks,
 * inline code, URLs, link destinations, HTML tags and emphasis markers are
 * never modified, and spaces are placed outside of markup
 * (`中文**bold**` -> `中文 **bold**`).
 */
export function spaceMarkdown(markdown: string, options: MarkdownSpacingOptions = {}): string {
	const opts: Required<MarkdownSpacingOptions> = { spaceAroundInlineCode: true, onFallback: () => {}, ...options };
	const lines = markdown.split('\n');
	const out: string[] = [];

	let fence: { char: string; length: number } | null = null;
	let inMathBlock = false;
	/** End condition of the current HTML block: a regex, or 'blank' (ends at a blank line). */
	let htmlBlockEnd: RegExp | 'blank' | null = null;
	let inFrontMatter = false;
	let inIndentedCode = false;
	/** Content columns of the open list items, innermost last. */
	const listStack: number[] = [];
	let prevBlank = true;

	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		// Keep CR of CRLF files untouched.
		const cr = raw.endsWith('\r') ? '\r' : '';
		const line = cr ? raw.slice(0, -1) : raw;
		const keep = () => { out.push(raw); };
		const blank = line.trim() === '';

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

		if (inMathBlock) {
			if (line.includes('$$')) inMathBlock = false;
			keep();
			continue;
		}

		if (htmlBlockEnd) {
			if (htmlBlockEnd === 'blank') {
				if (blank) htmlBlockEnd = null;
			} else if (htmlBlockEnd.test(line)) {
				htmlBlockEnd = null;
			}
			keep();
			prevBlank = blank;
			continue;
		}

		if (blank) {
			keep();
			prevBlank = true;
			continue;
		}

		// Container prefixes: block quotes are ignored for indentation purposes.
		const inner = line.replace(/^(?: {0,3}> ?)+/, '');
		const indent = columnWidth(inner.match(/^[ \t]*/)[0]);
		const listItem = inner.match(/^([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+|$)/);

		if (listItem) {
			const markerCol = columnWidth(listItem[1]);
			while (listStack.length && listStack[listStack.length - 1] > markerCol) listStack.pop();
			const spaces = columnWidth(listItem[3]);
			listStack.push(markerCol + listItem[2].length + (spaces >= 1 && spaces <= 4 ? spaces : 1));
		} else if (prevBlank) {
			while (listStack.length && listStack[listStack.length - 1] > indent) listStack.pop();
		}
		const base = listItem ? 0 : (listStack.length ? listStack[listStack.length - 1] : 0);

		// Indented code block (cannot interrupt a paragraph).
		if (!listItem && indent >= base + 4 && (prevBlank || inIndentedCode)) {
			inIndentedCode = true;
			keep();
			prevBlank = false;
			continue;
		}
		inIndentedCode = false;

		const content = listItem ? inner.slice(listItem[0].length) : inner.slice(Math.min(indent, base));
		const wasBlank = prevBlank;
		prevBlank = false;

		const fenceOpen = content.match(/^ {0,3}(`{3,}|~{3,})/);
		if (fenceOpen && !(fenceOpen[1][0] === '`' && content.slice(fenceOpen[0].length).includes('`'))) {
			fence = { char: fenceOpen[1][0], length: fenceOpen[1].length };
			keep();
			continue;
		}

		if (/^ {0,3}\$\$/.test(content)) {
			if (!content.trim().slice(2).includes('$$')) inMathBlock = true;
			keep();
			continue;
		}

		const html = htmlBlockStart(content, wasBlank);
		if (html) {
			if (html === 'blank' || !html.test(content)) htmlBlockEnd = html;
			keep();
			continue;
		}

		// Link reference definition: `[id]: https://...`
		if (/^ {0,3}\[[^\]]+\]:\s*\S/.test(content) && !/^ {0,3}\[\^/.test(content)) { keep(); continue; }

		out.push(spaceMarkdownLine(line, opts) + cr);
	}

	return out.join('\n');
}

function columnWidth(ws: string): number {
	let col = 0;
	for (const ch of ws) col = ch === '\t' ? col + 4 - (col % 4) : col + 1;
	return col;
}

const HTML_BLOCK_6 = /^ {0,3}<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:\s|\/?>|$)/i;
const HTML_BLOCK_7 = /^ {0,3}(?:<[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>|<\/[A-Za-z][A-Za-z0-9-]*\s*>)\s*$/;

/** CommonMark HTML block start conditions. Returns the end condition, or null. */
function htmlBlockStart(line: string, afterBlank: boolean): RegExp | 'blank' | null {
	if (/^ {0,3}<(?:pre|script|style|textarea)(?:\s|>|$)/i.test(line)) return /<\/(?:pre|script|style|textarea)>/i;
	if (/^ {0,3}<!--/.test(line)) return /-->/;
	if (/^ {0,3}<\?/.test(line)) return /\?>/;
	if (/^ {0,3}<![A-Za-z]/.test(line)) return />/;
	if (/^ {0,3}<!\[CDATA\[/.test(line)) return /\]\]>/;
	if (HTML_BLOCK_6.test(line)) return 'blank';
	if (afterBlank && HTML_BLOCK_7.test(line)) return 'blank';
	return null;
}

const LINE_PREFIX = /^(\s*(?:>\s?)*\s*(?:(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?)?(?:#{1,6}\s+)?)/;

function spaceMarkdownLine(line: string, opts: Required<MarkdownSpacingOptions>): string {
	const prefix = line.match(LINE_PREFIX)[1];
	const body = line.slice(prefix.length);
	if (!/[⺀-⿟぀-ㄯ㈀-䶿一-鿿豈-﫿]/.test(body)) return line;
	const segments = tokenizeInline(body, opts);
	const signature = structureSignature(segments);
	// Inserting a space next to emphasis markup can change how CommonMark pairs
	// the delimiters (`*` stops being able to close, ...). Check the result and
	// fall back to more conservative spacing when the structure changed.
	for (const level of ['full', 'noMarkup', 'textOnly'] as const) {
		const spaced = joinSegments(spaceSegments(segments, level));
		if (structureSignature(tokenizeInline(spaced, opts)) === signature) {
			if (level !== 'full') opts.onFallback(line);
			return prefix + spaced;
		}
	}
	opts.onFallback(line);
	return line;
}

/** Markup structure of a line, ignoring whitespace in text. */
function structureSignature(segments: Segment[]): string {
	const parts: string[] = [];
	for (const seg of segments) {
		const text = seg.text.replace(/\s+/g, '');
		if (seg.kind === 'text') {
			if (parts.length && parts[parts.length - 1].startsWith('text:')) parts[parts.length - 1] += text;
			else if (text) parts.push(`text:${text}`);
		} else {
			parts.push(`${seg.kind}:${text}`);
		}
	}
	return parts.join('\u0000');
}

const PUNCT = /[\p{P}\p{S}]/u;
const isWs = (c: string) => c === '' || /\s/u.test(c);
const isPunct = (c: string) => c !== '' && PUNCT.test(c);
const MARKERS = new Set(['*', '_', '~']);

const URL_RE = /(?:https?|ftp|file|joplin):\/\/[\p{L}\p{N}][^\s<]*/uy;
const URL_TRAIL = /[.,;:!?'"*_~\]。，、；：！？」』）】]+$/;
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
	length: number; // original length of the run
	remaining: number; // characters not used yet
	closeUsed: number; // characters used as closer (taken from the start of the run)
	openUsed: number; // characters used as opener (taken from the end of the run)
	canOpen: boolean;
	canClose: boolean;
	active: boolean;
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
	const linkBottoms: number[] = [];

	let i = 0;
	while (i < s.length) {
		const c = s[i];
		let m: string | null;

		if (linkClosers.has(i)) {
			const len = linkClosers.get(i);
			linkClosers.delete(i);
			// Emphasis cannot cross the link text boundary.
			const bottom = linkBottoms.pop() ?? 0;
			processEmphasis(delims, bottom);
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
			const end = findClosingBackticks(s, i + n, n);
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
			const math = matchInlineMath(s.slice(0, nextLinkCloser(linkClosers, i)), i);
			if (math) {
				push(math.strict ? { kind: 'opaque', text: math.text, rep: 'A' } : { kind: 'opaque', text: math.text, rep: '$' });
				i += math.text.length;
				continue;
			}
			if (matchInlineMath(s, i)) {
				// Could pair with a `$` outside of the current link text in some parsers.
				push({ kind: 'hard', text: '$' });
				i++;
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
			const close = findLinkClose(s, open, c === '!');
			if (close) {
				linkClosers.set(close.index, close.length);
				linkBottoms.push(delims.length);
				push({ kind: 'open', text: s.slice(i, open + 1) });
				i = open + 1;
				continue;
			}
		}

		if (/[a-z]/i.test(c) && (i === 0 || !/[A-Za-z]/.test(s[i - 1])) && (m = stickyMatch(URL_RE, s, i))) {
			const url = trimUrl(m, s, i, linkClosers);
			if (url.length > url.indexOf('//') + 2) {
				push({ kind: 'opaque', text: url, rep: 'A', repRight: Array.from(url).pop() });
				i += url.length;
				continue;
			}
		}

		if (c === '*' || c === '_' || c === '~' || c === '=' || c === '+') {
			let n = 1;
			while (s[i + n] === c) n++;
			const run = s.slice(i, i + n);
			const isEmphasisChar = c === '*' || c === '_' || c === '~';
			if (!isEmphasisChar && n !== 2) {
				// `=` / `+` are only markup as `==mark==` / `++ins++`.
				text += run;
				i += n;
				continue;
			}
			const before = i > 0 ? s[i - 1] : '';
			const after = s[i + n] ?? '';
			// Like micromark: a delimiter run next to another emphasis marker
			// (`**~~x~~**`) can always open / close on that side.
			const leftFlanking = (!isWs(after) && (!isPunct(after) || isWs(before) || isPunct(before))) || MARKERS.has(after);
			const rightFlanking = (!isWs(before) && (!isPunct(before) || isWs(after) || isPunct(after))) || MARKERS.has(before);
			// CommonMark rules; `_` cannot open/close inside a word.
			const canOpen = c === '_' ? leftFlanking && (!rightFlanking || isPunct(before)) : leftFlanking;
			const canClose = c === '_' ? rightFlanking && (!leftFlanking || isPunct(after)) : rightFlanking;
			flush();
			delims.push({ index: segs.length, char: c, length: n, remaining: n, closeUsed: 0, openUsed: 0, canOpen, canClose, active: true });
			segs.push({ kind: 'hard', text: run }); // final kind decided in expandDelimiters()
			i += n;
			continue;
		}

		text += c;
		i++;
	}
	flush();

	processEmphasis(delims, 0);
	return mergeText(expandDelimiters(segs, delims));
}

/**
 * The CommonMark "process emphasis" algorithm (plus GFM strikethrough and
 * Joplin's ==mark== / ++ins++, which need runs of the same length).
 * Records how much of each delimiter run is used as opener / closer.
 * Only delimiters from index `bottom` on are processed; they are then
 * deactivated.
 */
function processEmphasis(delims: Delim[], bottom: number) {
	for (let c = bottom; c < delims.length; c++) {
		const closer = delims[c];
		if (!closer.active || !closer.canClose) continue;
		while (closer.remaining > 0) {
			let o = c - 1;
			for (; o >= bottom; o--) {
				const opener = delims[o];
				if (!opener.active || !opener.canOpen || opener.remaining === 0 || opener.char !== closer.char) continue;
				if (closer.char === '*' || closer.char === '_') {
					const oddMatch = (opener.canClose || closer.canOpen)
						&& (opener.remaining + closer.remaining) % 3 === 0
						&& !(opener.remaining % 3 === 0 && closer.remaining % 3 === 0);
					if (oddMatch) continue;
				} else if (opener.remaining !== closer.remaining || opener.length > 2 || (closer.char !== '~' && opener.length !== 2)) {
					continue;
				}
				break;
			}
			if (o < bottom) break;
			const opener = delims[o];
			const use = closer.char === '*' || closer.char === '_'
				? (opener.remaining >= 2 && closer.remaining >= 2 ? 2 : 1)
				: closer.remaining;
			opener.remaining -= use;
			opener.openUsed += use;
			closer.remaining -= use;
			closer.closeUsed += use;
			// Delimiters between the opener and the closer can no longer match.
			for (let k = o + 1; k < c; k++) delims[k].active = false;
		}
	}
	for (let k = bottom; k < delims.length; k++) delims[k].active = false;
}

/** Splits each delimiter run into its closing part, unused (literal) part and opening part. */
function expandDelimiters(segs: Segment[], delims: Delim[]): Segment[] {
	const byIndex = new Map(delims.map(d => [d.index, d]));
	const out: Segment[] = [];
	segs.forEach((seg, index) => {
		const d = byIndex.get(index);
		if (!d) { out.push(seg); return; }
		const run = seg.text;
		if (d.closeUsed) out.push({ kind: 'close', text: run.slice(0, d.closeUsed) });
		// Unused delimiter characters are literal, but pangu must not put spaces
		// next to them (`*測` -> `* 測` would become a list item), so they are barriers.
		if (d.remaining) out.push({ kind: 'hard', text: run.slice(d.closeUsed, d.closeUsed + d.remaining) });
		if (d.openUsed) out.push({ kind: 'open', text: run.slice(run.length - d.openUsed) });
	});
	return out;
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

/** Position of the next run of exactly `n` backticks from `from`, or -1. */
function findClosingBackticks(s: string, from: number, n: number): number {
	const ticks = '`'.repeat(n);
	let j = from;
	while ((j = s.indexOf(ticks, j)) >= 0) {
		if (s[j + n] !== '`' && s[j - 1] !== '`') return j;
		while (s[j] === '`') j++;
	}
	return -1;
}

/** Finds the `]` closing the link text that starts at `[` (position `open`). */
function findLinkClose(s: string, open: number, isImage = false): { index: number; length: number } | null {
	let depth = 0;
	for (let j = open; j < s.length; j++) {
		const ch = s[j];
		if (ch === '\\') { j++; continue; }
		if (ch === '`') {
			// Code spans take precedence over the link brackets; an unmatched backtick run is literal.
			let n = 1;
			while (s[j + n] === '`') n++;
			const end = findClosingBackticks(s, j + n, n);
			j = (end >= 0 ? end + n : j + n) - 1;
			continue;
		}
		if (ch === '[') {
			// Links cannot contain links: if the brackets contain one, these brackets are literal.
			if (j > open && !isImage && s[j - 1] !== '!' && findLinkClose(s, j)) return null;
			depth++;
		} else if (ch === ']') {
			depth--;
			if (depth === 0) {
				const m = stickyMatch(LINK_DEST_RE, s, j) || stickyMatch(LINK_REF_RE, s, j);
				return m ? { index: j, length: m.length } : null;
			}
		}
	}
	return null;
}

function nextLinkCloser(linkClosers: Map<number, number>, from: number): number | undefined {
	let next = Infinity;
	for (const pos of linkClosers.keys()) if (pos > from && pos < next) next = pos;
	return next === Infinity ? undefined : next;
}

/**
 * Where a bare URL ends, following GFM's autolink literal rules: it stops at
 * whitespace or `<`, trailing punctuation and unbalanced `)` are not part of
 * it. It also stops at the end of an enclosing link text.
 */
function trimUrl(match: string, s: string, start: number, linkClosers: Map<number, number>): string {
	let url = match;
	const resource = url.indexOf('](');
	if (resource >= 0) url = url.slice(0, resource);
	for (const pos of linkClosers.keys()) {
		if (pos > start && pos - start < url.length) url = url.slice(0, pos - start);
	}
	for (;;) {
		const before = url;
		url = url.replace(URL_TRAIL, '').replace(/&[A-Za-z0-9]+;$/, '');
		if (url.endsWith(')')) {
			const open = (url.match(/\(/g) || []).length;
			const close = (url.match(/\)/g) || []).length;
			if (close > open) url = url.slice(0, -1);
		}
		if (url === before) return url;
	}
}

/** `$x$` / `$$x$$` inline math. */
function matchInlineMath(s: string, i: number): { text: string; strict: boolean } | null {
	if (s[i + 1] === '$') {
		const end = s.indexOf('$$', i + 2);
		return end > i + 2 ? { text: s.slice(i, end + 2), strict: true } : null;
	}
	// Joplin (markdown-it KaTeX): no space after the opening `$`, none before the
	// closing one, and no digit right after it.
	if (i + 1 < s.length && !/\s/.test(s[i + 1])) {
		let j = i + 1;
		while ((j = s.indexOf('$', j)) >= 0) {
			if (s[j - 1] !== '\\' && !/\s/.test(s[j - 1]) && !/\d/.test(s[j + 1] ?? '')) return { text: s.slice(i, j + 1), strict: true };
			j++;
		}
	}
	// Other parsers (remark-math, ...) accept any `$...$`: leave it alone too.
	let j = i + 1;
	while ((j = s.indexOf('$', j)) >= 0) {
		if (s[j - 1] !== '\\') return j > i + 1 ? { text: s.slice(i, j + 1), strict: false } : null;
		j++;
	}
	return null;
}
