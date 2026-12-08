import { pangu } from 'pangu/shared';

/**
 * A piece of an inline run, as seen by the spacing engine.
 *
 * - `text`:   plain text, pangu is applied to it.
 * - `opaque`: something that must not be changed (inline code, URL, math...)
 *             but that behaves like the character `rep` for the purpose of
 *             deciding whether a space is needed next to it.
 * - `open` / `close`: transparent markup such as `**`, `[`, `](url)`. Spacing
 *             is decided "through" them, and an inserted space is placed
 *             outside of the markup (`中文 **bold**`, not `中文** bold**`).
 * - `hard`:   a barrier (HTML tag, table pipe, line break...): never insert
 *             a space across it.
 */
export type SegmentKind = 'text' | 'opaque' | 'open' | 'close' | 'hard';

export interface Segment {
	kind: SegmentKind;
	text: string;
	/** For `opaque` segments: the character it behaves like at its edges. */
	rep?: string;
	/** For `opaque` segments: the character it behaves like at its right edge, when different from `rep`. */
	repRight?: string;
}

export function spaceText(text: string): string {
	return pangu.spaceText(text);
}

const isSpace = (c: string) => /\s/.test(c);

function firstChar(s: string): string {
	for (const c of s) return c;
	return '';
}

function lastChar(s: string): string {
	const chars = Array.from(s);
	return chars.length ? chars[chars.length - 1] : '';
}

/** Whether pangu would put a space between character `a` and character `b`. */
export function needsSpaceBetween(a: string, b: string): boolean {
	if (!a || !b || isSpace(a) || isSpace(b)) return false;
	const joined = a + b;
	const spaced = pangu.spaceText(joined);
	return spaced !== joined && spaced === `${a} ${b}`;
}

function edgeChar(seg: Segment, side: 'left' | 'right'): string {
	if (seg.kind === 'opaque') return (side === 'right' && seg.repRight) || seg.rep || '';
	return side === 'left' ? firstChar(seg.text) : lastChar(seg.text);
}

export interface SpacingPlan {
	/** The segments, with pangu applied to `text` segments. */
	segments: Segment[];
	/** Indexes (into `segments`, ascending) before which a space must be inserted. */
	insertBefore: number[];
}

/**
 * Applies pangu to every `text` segment and works out where spaces must be
 * inserted at the boundaries between segments.
 */
/**
 * - `full`: spaces may be inserted anywhere, outside of markup.
 * - `noMarkup`: no space is inserted across markup (only between directly adjacent segments).
 * - `textOnly`: only pangu inside text segments, nothing inserted between segments.
 */
export type SpacingLevel = 'full' | 'noMarkup' | 'textOnly';

export function planSpacing(segments: Segment[], level: SpacingLevel = 'full'): SpacingPlan {
	const segs: Segment[] = segments.map(s => (s.kind === 'text' ? { ...s, text: spaceText(s.text) } : { ...s }));
	const insertBefore: number[] = [];

	let lastContent = -1;
	let markersSince: number[] = [];

	for (let i = 0; i < segs.length; i++) {
		const seg = segs[i];
		if (seg.kind === 'hard') {
			lastContent = -1;
			markersSince = [];
			continue;
		}
		if (seg.kind === 'open' || seg.kind === 'close') {
			if (lastContent >= 0) markersSince.push(i);
			continue;
		}
		if (seg.kind === 'text' && seg.text === '') continue;

		if (lastContent >= 0 && level !== 'textOnly' && !(level === 'noMarkup' && markersSince.length)) {
			const a = edgeChar(segs[lastContent], 'right');
			const b = edgeChar(seg, 'left');
			if (needsSpaceBetween(a, b)) {
				// Put the space after the closing markers and before the opening ones.
				const firstOpen = markersSince.find(idx => segs[idx].kind === 'open');
				insertBefore.push(firstOpen !== undefined ? firstOpen : i);
			}
		}

		lastContent = i;
		markersSince = [];
	}

	return { segments: segs, insertBefore };
}

/** Like planSpacing(), but returns the final list of segments with the spaces inserted. */
export function spaceSegments(segments: Segment[], level: SpacingLevel = 'full'): Segment[] {
	const { segments: segs, insertBefore } = planSpacing(segments, level);
	const result: Segment[] = [];
	let k = 0;
	for (let i = 0; i < segs.length; i++) {
		while (k < insertBefore.length && insertBefore[k] === i) {
			result.push({ kind: 'text', text: ' ' });
			k++;
		}
		result.push(segs[i]);
	}
	return result;
}

export function joinSegments(segments: Segment[]): string {
	return segments.map(s => s.text).join('');
}
