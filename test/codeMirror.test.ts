import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, Transaction, TransactionSpec } from '@codemirror/state';
import { history, undo, redo } from '@codemirror/commands';
import contentScript from '../src/contentScripts/codeMirror';

// A minimal stand-in for EditorView + Joplin's CodeMirrorControl.
function setup(doc: string) {
	const view = {
		state: EditorState.create({ doc, extensions: [history()], selection: { anchor: 4 } }),
		dispatch(spec: TransactionSpec | Transaction) {
			const tr = spec instanceof Transaction ? spec : view.state.update(spec);
			view.state = tr.state;
		},
	};
	const commands: Record<string, (...args: unknown[])=> unknown> = {};
	contentScript({ contentScriptId: 'x', postMessage: null }).plugin({
		cm6: true,
		editor: view,
		registerCommand: (name: string, fn: (...args: unknown[])=> unknown) => { commands[name] = fn; },
	});
	return { view, commands };
}

test('setText is one undoable step and keeps the cursor', () => {
	const { view, commands } = setup('中文abc中文def');
	const before = commands['panguSpacing.getText']();
	assert.equal(before, '中文abc中文def');

	assert.equal(commands['panguSpacing.setText']('中文 abc 中文 def', before), true);
	assert.equal(view.state.doc.toString(), '中文 abc 中文 def');
	assert.equal(view.state.selection.main.head, 5); // cursor moved past the inserted space

	undo(view);
	assert.equal(view.state.doc.toString(), '中文abc中文def');
	redo(view);
	assert.equal(view.state.doc.toString(), '中文 abc 中文 def');
});

test('setText refuses when the text changed meanwhile', () => {
	const { view, commands } = setup('中文abc');
	assert.equal(commands['panguSpacing.setText']('中文 abc', 'something else'), false);
	assert.equal(view.state.doc.toString(), '中文abc');
});
