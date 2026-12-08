// CodeMirror 6 content script: lets the plugin read the Markdown editor's text
// and replace it as one undoable transaction (so Ctrl+Z / Ctrl+Y work).

import { diffText } from '../lib/textDiff';

/* eslint-disable @typescript-eslint/no-explicit-any -- CodeMirror objects */

export const GET_TEXT_COMMAND = 'panguSpacing.getText';
export const SET_TEXT_COMMAND = 'panguSpacing.setText';

export default (_context: { contentScriptId: string; postMessage: any }) => {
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
		},
	};
};
