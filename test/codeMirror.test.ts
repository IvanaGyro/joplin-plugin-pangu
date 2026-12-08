import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, Extension, Transaction, TransactionSpec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { history, undo, redo } from '@codemirror/commands';
import contentScript from '../src/contentScripts/codeMirror';

/* eslint-disable @typescript-eslint/no-explicit-any -- stand-ins */

// A minimal stand-in for EditorView + Joplin's CodeMirrorControl.
function setup(doc: string, postMessage: ((message: unknown)=> Promise<any>) | null = null) {
	const extensions: Extension[] = [history()];
	const view = {
		state: EditorState.create({ doc, extensions, selection: { anchor: 4 } }),
		dispatch(spec: TransactionSpec | Transaction) {
			const tr = spec instanceof Transaction ? spec : view.state.update(spec);
			view.state = tr.state;
		},
	};
	const commands: Record<string, (...args: unknown[])=> unknown> = {};
	contentScript({ contentScriptId: 'x', postMessage }).plugin({
		cm6: true,
		editor: view,
		registerCommand: (name: string, fn: (...args: unknown[])=> unknown) => { commands[name] = fn; },
		addExtension: (extension: Extension) => {
			extensions.push(extension);
			view.state = EditorState.create({ doc: view.state.doc, selection: view.state.selection, extensions });
		},
	});
	return { view, commands };
}

/** The attributes the editor's content element would get. */
function contentAttributes(state: EditorState): Record<string, string> {
	const result: Record<string, string> = {};
	for (const attrs of state.facet(EditorView.contentAttributes) as any[]) {
		Object.assign(result, typeof attrs === 'function' ? attrs({ state }) : attrs);
	}
	return result;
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

test('the editor asks for its style when it opens', async () => {
	const messages: unknown[] = [];
	const { view } = setup('中文abc', async message => { messages.push(message); return { enabled: true, lang: 'zh-TW' }; });
	await new Promise(resolve => setTimeout(resolve, 0));
	assert.deepEqual(messages, [{ type: 'getEditorStyle' }]);
	// The browser's own text-autospace is turned off: the plugin adds the gaps.
	assert.deepEqual(contentAttributes(view.state), { style: 'text-autospace: no-autospace' });
});

test('the plugin can change or turn off the editor style; the text is never touched', () => {
	const { view, commands } = setup('中文 abc');
	assert.deepEqual(contentAttributes(view.state), {});
	commands['panguSpacing.setEditorStyle']({ enabled: true, lang: '' });
	assert.deepEqual(contentAttributes(view.state), { style: 'text-autospace: no-autospace' });
	commands['panguSpacing.setEditorStyle']({ enabled: false, lang: 'zh-TW' });
	assert.deepEqual(contentAttributes(view.state), {});
	assert.equal(view.state.doc.toString(), '中文 abc');
	// Turning the style on and off is not an undo step.
	assert.equal(undo(view), false);
});
