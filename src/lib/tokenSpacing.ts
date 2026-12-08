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
