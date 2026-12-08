// CodeMirror 6 content script:
// - lets the plugin read the Markdown editor's text and replace it as one
//   undoable transaction (so Ctrl+Z / Ctrl+Y work);
// - shows the `text-autospace: normal` gaps in the editor, through Markdown
//   marks (see lib/editorAutospace.ts).

import { Compartment, Extension, Facet, RangeSetBuilder } from '@codemirror/state';
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from '@codemirror/view';
import { syntaxTree } from '@codemirror/language';
import { diffText } from '../lib/textDiff';
import { EditorAutospaceConfig, EditorAutospaceStyle, editorAutospaceConfig } from '../lib/editorStyle';
import { findAutospaceGaps } from '../lib/editorAutospace';

/* eslint-disable @typescript-eslint/no-explicit-any -- CodeMirror objects */

export const GET_TEXT_COMMAND = 'panguSpacing.getText';
export const SET_TEXT_COMMAND = 'panguSpacing.setText';
export const SET_EDITOR_STYLE_COMMAND = 'panguSpacing.setEditorStyle';
export const GET_EDITOR_STYLE_MESSAGE = 'getEditorStyle';

const autospaceConfigFacet = Facet.define<EditorAutospaceConfig, EditorAutospaceConfig>({
	combine: values => values[values.length - 1] ?? { isChinese: false },
});

// Chromium's gap is 1/8 of the ideographic advance.
const GAP = '0.125ic';
const gapEnd = Decoration.mark({ class: 'cm-panguAutospaceEnd' });
const gapStart = Decoration.mark({ class: 'cm-panguAutospaceStart' });

function buildDecorations(view: EditorView): DecorationSet {
	const { isChinese } = view.state.facet(autospaceConfigFacet);
	const gaps = findAutospaceGaps(view.state, view.visibleRanges, isChinese);
	const builder = new RangeSetBuilder<Decoration>();
	for (const gap of gaps.sort((a, b) => a.from - b.from)) builder.add(gap.from, gap.to, gap.side === 'end' ? gapEnd : gapStart);
	return builder.finish();
}

const autospacePlugin = ViewPlugin.fromClass(class {
	public decorations: DecorationSet;
	public constructor(view: EditorView) {
		this.decorations = buildDecorations(view);
	}
	public update(update: ViewUpdate) {
		if (
			update.docChanged || update.viewportChanged
			|| syntaxTree(update.state) !== syntaxTree(update.startState)
			|| update.state.facet(autospaceConfigFacet) !== update.startState.facet(autospaceConfigFacet)
		) {
			this.decorations = buildDecorations(update.view);
		}
	}
}, { decorations: plugin => plugin.decorations });

const autospaceTheme = EditorView.theme({
	'.cm-panguAutospaceEnd': { marginInlineEnd: GAP },
	'.cm-panguAutospaceStart': { marginInlineStart: GAP },
	// The browser's own text-autospace stops at hidden Markdown marks and would
	// double the gaps the plugin adds: turn it off everywhere in the editor,
	// also where a user stylesheet (userchrome.css) turns it on for .cm-line.
	'& .cm-content, & .cm-content *': { textAutospace: 'no-autospace !important' },
});

export function editorStyleExtension(style: EditorAutospaceStyle | null | undefined): Extension {
	const config = editorAutospaceConfig(style);
	if (!config) return [];
	return [
		autospaceConfigFacet.of(config),
		autospacePlugin,
		autospaceTheme,
	];
}

export default (context: { contentScriptId: string; postMessage: (message: unknown)=> Promise<any> }) => {
	return {
		plugin: (codeMirrorWrapper: any) => {
			if (!codeMirrorWrapper.cm6) return; // The legacy CodeMirror 5 editor is not supported.

			const view = codeMirrorWrapper.editor;

			codeMirrorWrapper.registerCommand(GET_TEXT_COMMAND, () => {
				return view.state.doc.toString();
			});

			// Replaces the text only if the editor still contains `expectedText`.
			// Returns true on success.
			codeMirrorWrapper.registerCommand(SET_TEXT_COMMAND, (newText: string, expectedText?: string) => {
				const current: string = view.state.doc.toString();
				if (typeof expectedText === 'string' && current !== expectedText) return false;
				const changes = diffText(current, newText);
				if (changes.length) {
					view.dispatch({
						changes,
						userEvent: 'input.pangu',
						scrollIntoView: false,
					});
				}
				return true;
			});

			// text-autospace in the editor
			const autospace = new Compartment();
			codeMirrorWrapper.addExtension(autospace.of([]));
			const applyStyle = (style: EditorAutospaceStyle | null | undefined) => {
				view.dispatch({ effects: autospace.reconfigure(editorStyleExtension(style)) });
				return true;
			};
			// The plugin pushes the style when the settings change...
			codeMirrorWrapper.registerCommand(SET_EDITOR_STYLE_COMMAND, applyStyle);
			// ...and every new editor asks for it.
			if (context.postMessage) {
				Promise.resolve(context.postMessage({ type: GET_EDITOR_STYLE_MESSAGE }))
					.then(applyStyle)
					.catch((error: unknown) => console.warn('panguSpacing: could not read the editor style', error));
			}
		},
	};
};
