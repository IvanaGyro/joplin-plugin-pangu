// `text-autospace: normal` for the Markdown editor, computed by the plugin.
//
// Chromium's own text-autospace does not work well in Joplin's editor:
// - Joplin hides Markdown marks (`**`, the `\` of escapes, `](url)`...) with
//   CodeMirror replace decorations, and CodeMirror puts <img class="cm-widgetBuffer">
//   next to them. An <img> is an atomic inline, so Chromium adds no gap across
//   it: `我**123**` shows as `我123` without the gap the viewer has.
// - Where the marks are visible, the characters next to each other are `我`
//   and `*`, and `*` is not a "narrow" character, so there is no gap either.
//
// So the editor turns the browser's text-autospace off and the plugin adds
// the gap itself, using the Markdown syntax tree: Markdown marks are looked
// through, and the gap goes between the characters that end up next to each
// other in the rendered note, outside of the marks (like pangu puts a space:
// `我 **123** 哈哈`). It is the same with the marks hidden or shown, so text
// does not move when the cursor enters a line. Spaces in the note are never
// hidden (no `replace`).

import { EditorState } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';
import { autospaceBetween } from './eastAsianSpacing';

/** A character that gets the gap on one of its sides. */
export interface AutospaceGap {
	from: number;
	to: number;
	/** `end`: gap after the character; `start`: gap before it. */
	side: 'start' | 'end';
}

const enum Kind { Content = 0, Open = 1, Close = 2, Barrier = 3 }

/** Blocks shown as code or not shown as text: no gap inside. */
const SKIP_BLOCKS = new Set([
	'FencedCode', 'CodeBlock', 'HTMLBlock', 'CommentBlock', 'ProcessingInstructionBlock',
	'BlockMath', 'FrontMatter',
]);

/** Inline nodes that are not plain text in the viewer (or are replaced by a widget in the editor). */
const BARRIERS = new Set([
	'Image', 'HTMLTag', 'Comment', 'ProcessingInstruction', 'Entity', 'InlineMath',
	'TableDelimiter', 'TaskMarker', 'HardBreak',
]);


function isMark(name: string) {
	return name.endsWith('Mark') || name.endsWith('Marker');
}

/**
 * Finds where the gaps go in the lines that intersect `ranges`.
 * `isChinese`: whether the text is Chinese, which decides the UTR #59
 * "conditional" characters (`\ @ % ...`), as Chromium does from `lang`.
 */
export function findAutospaceGaps(state: EditorState, ranges: readonly { from: number; to: number }[], isChinese: boolean): AutospaceGap[] {
	const gaps: AutospaceGap[] = [];
	const tree = syntaxTree(state);
	const doc = state.doc;
	let lastLine = 0;

	for (const range of ranges) {
		let pos = Math.max(range.from, 0);
		while (pos <= range.to && pos <= doc.length) {
			const line = doc.lineAt(pos);
			pos = line.to + 1;
			if (line.number <= lastLine) continue;
			lastLine = line.number;
			if (!line.length) continue;

			// What every UTF-16 unit of the line is.
			const kinds = new Uint8Array(line.length);
			const paint = (from: number, to: number, kind: Kind) => {
				for (let i = Math.max(from, line.from); i < Math.min(to, line.to); i++) kinds[i - line.from] = kind;
			};
			tree.iterate({
				from: line.from,
				to: line.to,
				enter: node => {
					const name = node.name;
					if (SKIP_BLOCKS.has(name) || BARRIERS.has(name)) {
						paint(node.from, node.to, Kind.Barrier);
						return false;
					}
					if (name === 'Escape') {
						paint(node.from, node.from + 1, Kind.Open); // the backslash
						return false;
					}
					if (name === 'Link') {
						// `](url "title")`: none of it is shown in the viewer.
						const brackets = node.node.getChildren('LinkMark').filter(m => doc.sliceString(m.from, m.to) === ']');
						if (brackets.length) paint(brackets[brackets.length - 1].from, node.to, Kind.Close);
						return undefined;
					}
					const parent = node.node.parent;
					if (isMark(name)) {
						paint(node.from, node.to, parent && node.from === parent.from ? Kind.Open : Kind.Close);
					} else if (parent && parent.name === 'Link' && kinds[Math.max(node.from, line.from) - line.from] === Kind.Close) {
						return false; // URL, title, label after `]`: already painted
					}
					return undefined;
				},
			});

			const text = doc.sliceString(line.from, line.to);
			let prev: { from: number; to: number; ch: string } | null = null;
			let marks: Kind[] = [];
			let i = 0;
			for (const ch of text) {
				const kind = kinds[i] as Kind;
				const from = line.from + i;
				i += ch.length;
				if (kind === Kind.Barrier) {
					prev = null;
					marks = [];
				} else if (kind === Kind.Open || kind === Kind.Close) {
					if (prev) marks.push(kind);
				} else {
					if (prev && autospaceBetween(prev.ch, ch, isChinese)) {
						// Gap after the closing marks and before the opening ones.
						if (marks.length && marks.every(k => k === Kind.Close)) gaps.push({ from, to: from + ch.length, side: 'start' });
						else gaps.push({ from: prev.from, to: prev.to, side: 'end' });
					}
					prev = { from, to: from + ch.length, ch };
					marks = [];
				}
			}
		}
	}
	return gaps;
}
