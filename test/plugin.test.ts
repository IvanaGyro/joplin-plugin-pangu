// Smoke test of the built plugin (dist/index.js, created by `npm run dist` or
// `npm install`) against a fake `joplin` API: registration and the whole
// "add spaces" flow, through the Markdown editor and through the data API.

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

/* eslint-disable @typescript-eslint/no-explicit-any -- fake API */

const bundlePath = join(__dirname, '..', 'dist', 'index.js');

interface Fake {
	commands: Record<string, any>;
	toolbarButtons: string[];
	menuItems: { id: string; command: string; location: string; options: any }[];
	settings: Record<string, any>;
	settingItems: Record<string, any>;
	messageBoxes: string[];
	messageBoxAnswer: number;
	toasts: string[];
	note: { id: string; title: string; body: string; markup_language: number };
	editorText: string | null; // null = no Markdown editor
	editorTransactions: number;
	editorStyles: any[];
	dataPuts: any[];
	onMessage: Record<string, (message: any)=> Promise<any>>;
	onSettingChange: ((event: { keys: string[] })=> Promise<void>) | null;
}

let fake: Fake;

async function loadPlugin() {
	const joplin = {
		plugins: { register: (p: any) => { (joplin as any).plugin = p; } },
		settings: {
			registerSection: async () => {},
			registerSettings: async (items: any) => {
				fake.settingItems = items;
				for (const [k, v] of Object.entries<any>(items)) if (!(k in fake.settings)) fake.settings[k] = v.value;
			},
			value: async (k: string) => fake.settings[k],
			setValue: async (k: string, v: any) => { fake.settings[k] = v; },
			onChange: async (handler: any) => { fake.onSettingChange = handler; },
			globalValue: async (k: string) => (k === 'locale' ? 'zh_TW' : undefined),
		},
		contentScripts: {
			register: async () => {},
			onMessage: async (id: string, handler: any) => { fake.onMessage[id] = handler; },
		},
		commands: {
			register: async (c: any) => { fake.commands[c.name] = c; },
			execute: async (name: string, arg: any) => {
				if (name !== 'editor.execCommand') throw new Error(`unexpected command ${name}`);
				if (fake.editorText === null) return undefined; // Rich Text editor: unknown command
				if (arg.name === 'panguSpacing.getText') return fake.editorText;
				if (arg.name === 'panguSpacing.setText') {
					const [text, expected] = arg.args;
					if (expected !== fake.editorText) return false;
					fake.editorText = text;
					fake.editorTransactions++;
					return true;
				}
				if (arg.name === 'panguSpacing.setEditorStyle') {
					fake.editorStyles.push(arg.args[0]);
					return true;
				}
				return undefined;
			},
		},
		views: {
			toolbarButtons: { create: async (id: string) => { fake.toolbarButtons.push(id); } },
			menuItems: { create: async (id: string, command: string, location: string, options: any) => { fake.menuItems.push({ id, command, location, options }); } },
			menus: { create: async () => { throw new Error('no sub-menu expected'); } },
			dialogs: {
				showMessageBox: async (m: string) => { fake.messageBoxes.push(m); return fake.messageBoxAnswer; },
				showToast: async (t: any) => { fake.toasts.push(t.message); },
			},
		},
		workspace: { selectedNote: async () => fake.note },
		data: {
			get: async () => ({ body: fake.note.body }),
			put: async (_path: any, _q: any, body: any) => { fake.dataPuts.push(body); fake.note.body = body.body; },
		},
	};
	runInNewContext(readFileSync(bundlePath, 'utf8'), { joplin, console });
	await (joplin as any).plugin.onStart();
}

// Objects created inside the vm context have other prototypes: compare plain copies.
const plain = (v: unknown) => JSON.parse(JSON.stringify(v));

const apply = () => fake.commands['panguSpacing.applyToNote'].execute();

beforeEach(async () => {
	fake = {
		commands: {}, toolbarButtons: [], menuItems: [], settings: {}, settingItems: {},
		messageBoxes: [], messageBoxAnswer: 0, toasts: [],
		note: { id: 'n1', title: '測試', body: '中文abc中文', markup_language: 1 },
		editorText: null, editorTransactions: 0, editorStyles: [], dataPuts: [],
		onMessage: {}, onSettingChange: null,
	};
	await loadPlugin();
});

test('the built bundle exists', () => {
	assert.ok(existsSync(bundlePath), 'run `npm run dist` first');
});

test('registers one command, one toolbar button and one Tools menu item; no own undo', () => {
	assert.deepEqual(Object.keys(fake.commands), ['panguSpacing.applyToNote']);
	assert.deepEqual(fake.toolbarButtons, ['panguSpacingApplyButton']);
	assert.deepEqual(plain(fake.menuItems), [{ id: 'panguSpacingApplyMenuItem', command: 'panguSpacing.applyToNote', location: 'tools', options: { accelerator: 'CmdOrCtrl+Alt+P' } }]);
	assert.equal(fake.settings.joplinLocale, 'zh_TW');
	assert.equal(fake.settings.autospaceLang, 'auto');
	assert.equal(fake.settings.editorAutospace, true);
});

test('the Markdown editor gets text-autospace: normal and the same lang as the viewer', async () => {
	const ask = fake.onMessage['panguSpacing.codeMirror'];
	assert.deepEqual(plain(await ask({ type: 'getEditorStyle' })), { enabled: true, lang: 'zh-TW' });
	assert.equal(await ask({ type: 'something else' }), null);

	fake.editorText = '';
	fake.settings.autospaceLang = 'none';
	await fake.onSettingChange({ keys: ['autospaceLang'] });
	fake.settings.editorAutospace = false;
	await fake.onSettingChange({ keys: ['editorAutospace'] });
	await fake.onSettingChange({ keys: ['renderMode'] }); // unrelated: nothing sent
	assert.deepEqual(plain(fake.editorStyles), [{ enabled: true, lang: '' }, { enabled: false, lang: '' }]);
});

test('Markdown editor: confirm, then one editor transaction (undoable with Ctrl+Z)', async () => {
	fake.editorText = '用中文寫code';
	await apply();
	assert.equal(fake.messageBoxes.length, 1);
	assert.match(fake.messageBoxes[0], /Ctrl\+Z/);
	assert.equal(fake.editorText, '用中文寫 code');
	assert.equal(fake.editorTransactions, 1);
	assert.deepEqual(fake.dataPuts, []);
});

test('Markdown editor with confirmation turned off: no dialog', async () => {
	fake.editorText = '中文abc';
	fake.settings.confirmBeforeApply = false;
	await apply();
	assert.equal(fake.messageBoxes.length, 0);
	assert.equal(fake.editorText, '中文 abc');
});

test('cancel leaves the note alone', async () => {
	fake.editorText = '中文abc';
	fake.messageBoxAnswer = 1;
	await apply();
	assert.equal(fake.editorText, '中文abc');
	assert.equal(fake.editorTransactions, 0);
});

test('no Markdown editor: always confirms (warning about undo), then writes with the data API', async () => {
	fake.settings.confirmBeforeApply = false;
	await apply();
	assert.equal(fake.messageBoxes.length, 1);
	assert.match(fake.messageBoxes[0], /無法用 Ctrl\+Z 復原/);
	assert.deepEqual(plain(fake.dataPuts), [{ body: '中文 abc 中文' }]);
});

test('nothing to change: only a toast', async () => {
	fake.editorText = '中文 abc';
	await apply();
	assert.equal(fake.messageBoxes.length, 0);
	assert.equal(fake.editorTransactions, 0);
	assert.equal(fake.toasts.length, 1);
});

test('HTML notes are refused', async () => {
	fake.note.markup_language = 2;
	await apply();
	assert.equal(fake.messageBoxes.length, 0);
	assert.deepEqual(fake.dataPuts, []);
});
