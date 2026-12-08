// CodeMirror 6 content script:
// - lets the plugin read the Markdown editor's text and replace it as one
//   undoable transaction (so Ctrl+Z / Ctrl+Y work);
// - applies `text-autospace: normal` (and the same `lang` as the viewer) to the editor.

import { Compartment } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { diffText } from '../lib/textDiff';
import { EditorAutospaceStyle, editorAutospaceAttributes } from '../lib/editorStyle';

/* eslint-disable @typescript-eslint/no-explicit-any -- CodeMirror objects */

export const GET_TEXT_COMMAND = 'panguSpacing.getText';
export const SET_TEXT_COMMAND = 'panguSpacing.setText';
export const SET_EDITOR_STYLE_COMMAND = 'panguSpacing.setEditorStyle';
export const GET_EDITOR_STYLE_MESSAGE = 'getEditorStyle';

export function editorStyleExtension(style: EditorAutospaceStyle | null | undefined) {
	const attributes = editorAutospaceAttributes(style);
	return attributes ? EditorView.contentAttributes.of(attributes) : [];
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
