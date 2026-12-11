import joplin from 'api';
import { ContentScriptType, MenuItemLocation, SettingItemType, ToolbarButtonLocation } from 'api/types';
import { spaceMarkdown } from './lib/markdownSpacing';
import { diffText } from './lib/textDiff';
import { AUTOSPACE_LANG_OPTIONS, CSS_AUTOSPACE_OPTIONS, RenderMode, SECTION, resolveAutospaceLang } from './lib/settings';
import { EditorAutospaceStyle } from './lib/editorStyle';

const MARKDOWN_IT_SCRIPT_ID = 'panguSpacing.markdownIt';
const CODEMIRROR_SCRIPT_ID = 'panguSpacing.codeMirror';
// Must match the names registered in contentScripts/codeMirror.ts
const GET_TEXT_COMMAND = 'panguSpacing.getText';
const SET_TEXT_COMMAND = 'panguSpacing.setText';
const SET_EDITOR_STYLE_COMMAND = 'panguSpacing.setEditorStyle';
const GET_EDITOR_STYLE_MESSAGE = 'getEditorStyle';

const APPLY_COMMAND = 'panguSpacing.applyToNote';

const MARKUP_LANGUAGE_HTML = 2;


/* ------------------------------------------------------------------------ */
/* Reading / writing the note                                               */
/* ------------------------------------------------------------------------ */

interface NoteRef {
	id: string;
	title: string;
	markupLanguage: number;
}

async function currentNote(): Promise<NoteRef | null> {
	const note = await joplin.workspace.selectedNote();
	if (!note) return null;
	return { id: note.id, title: note.title || '(未命名)', markupLanguage: note.markup_language };
}

/**
 * Returns the text of the Markdown editor, or null when it is not available
 * (Rich Text editor, mobile, legacy editor...).
 */
async function editorText(): Promise<string | null> {
	try {
		const text = await joplin.commands.execute('editor.execCommand', { name: GET_TEXT_COMMAND });
		return typeof text === 'string' ? text : null;
	} catch (error) {
		return null;
	}
}

/** The note text, preferably from the Markdown editor so that unsaved edits are included. */
async function readNote(note: NoteRef): Promise<{ text: string; fromEditor: boolean }> {
	const text = await editorText();
	if (text !== null) return { text, fromEditor: true };
	const data = await joplin.data.get(['notes', note.id], { fields: ['body'] });
	return { text: data.body ?? '', fromEditor: false };
}

/**
 * Replaces the note text. Through the Markdown editor when possible, as one
 * transaction, so that the editor's own undo / redo (Ctrl+Z / Ctrl+Y) works.
 */
async function writeNote(note: NoteRef, expected: string, newText: string, viaEditor: boolean): Promise<void> {
	if (viaEditor) {
		const ok = await joplin.commands.execute('editor.execCommand', { name: SET_TEXT_COMMAND, args: [newText, expected] });
		if (ok === true) return;
		throw new Error('筆記內容在處理期間已變更，未做任何修改。請再試一次。');
	}
	await joplin.data.put(['notes', note.id], null, { body: newText });
}

async function toast(message: string, type: 'info' | 'success' | 'error' = 'info') {
	try {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- ToastType values
		await joplin.views.dialogs.showToast({ message, type: type as any, duration: 4000 });
	} catch (error) {
		// Older apps without toasts
		await joplin.views.dialogs.showMessageBox(message);
	}
}

async function confirm(message: string): Promise<boolean> {
	const button = await joplin.views.dialogs.showMessageBox(message);
	return button === 0; // 0 = OK, 1 = Cancel
}

/* ------------------------------------------------------------------------ */
/* Commands                                                                 */
/* ------------------------------------------------------------------------ */

async function applyToCurrentNote() {
	const note = await currentNote();
	if (!note) {
		await toast('請先選取一則筆記。');
		return;
	}
	if (note.markupLanguage === MARKUP_LANGUAGE_HTML) {
		await toast('這是 HTML 筆記，盤古之白只支援 Markdown 筆記。', 'error');
		return;
	}

	const { text, fromEditor } = await readNote(note);
	const spaceAroundInlineCode = (await joplin.settings.value('spaceAroundInlineCode')) !== false;
	const newText = spaceMarkdown(text, { spaceAroundInlineCode });

	if (newText === text) {
		await toast('這則筆記已經有盤古之白了，不需要修改。', 'success');
		return;
	}

	const changeCount = diffText(text, newText).length;

	// Outside of the Markdown editor the change cannot be undone with Ctrl+Z, so
	// always ask in that case, even when confirmation is turned off.
	if (!fromEditor || await joplin.settings.value('confirmBeforeApply')) {
		const ok = await confirm([
			`要在筆記「${note.title}」中加入盤古之白嗎？`,
			'',
			`將修改 ${changeCount} 處（在中文與英文、數字之間插入空白）。`,
			'程式碼、網址、連結位址與 Markdown 語法不會被修改。',
			'',
			...(fromEditor
				? ['套用後可以按 Ctrl+Z（macOS：Cmd+Z）復原。']
				: [
					'⚠ 目前不是在 Markdown 編輯器中，套用後無法用 Ctrl+Z 復原，',
					'只能透過「筆記歷史」找回舊內容。',
					'建議先切換到 Markdown 編輯器再執行。',
				]),
		].join('\n'));
		if (!ok) return;
	}

	// Re-read in case the note changed while the dialog was open.
	const latest = await readNote(note);
	if (latest.text !== text) {
		await toast('筆記內容在確認期間已變更，未做任何修改。請再試一次。', 'error');
		return;
	}

	try {
		await writeNote(note, text, newText, latest.fromEditor);
	} catch (error) {
		await toast(error.message || String(error), 'error');
		return;
	}

	await toast(`已加入盤古之白（${changeCount} 處）。`, 'success');
}

/* ------------------------------------------------------------------------ */
/* text-autospace in the Markdown editor                                    */
/* ------------------------------------------------------------------------ */

async function editorStyle(): Promise<EditorAutospaceStyle> {
	return {
		enabled: (await joplin.settings.value('editorAutospace')) !== false,
		lang: resolveAutospaceLang(await joplin.settings.value('autospaceLang'), await joplin.settings.value('joplinLocale')),
	};
}

/** Sends the current style to the open Markdown editor (others ask for it when they open). */
async function pushEditorStyle() {
	try {
		await joplin.commands.execute('editor.execCommand', { name: SET_EDITOR_STYLE_COMMAND, args: [await editorStyle()] });
	} catch (error) {
		// No Markdown editor open
	}
}

/* ------------------------------------------------------------------------ */
/* Registration                                                             */
/* ------------------------------------------------------------------------ */

async function registerSettings() {
	await joplin.settings.registerSection(SECTION, {
		label: '盤古之白 Pangu',
		iconName: 'fas fa-text-width',
		description: '在中文與英文、數字之間加上空白（盤古之白）。',
	});

	await joplin.settings.registerSettings({
		renderMode: {
			section: SECTION,
			public: true,
			type: SettingItemType.String,
			isEnum: true,
			value: RenderMode.Css,
			label: '預覽區顯示方式',
			description: '只影響預覽（Viewer）的顯示，不會修改筆記內容。CSS 方式需要 Chromium 140 以上（Joplin 3.x 新版內建）；若沒有效果，請改用「pangu.js」。變更後需重新渲染筆記（編輯一下筆記或重新開啟 Joplin）才會生效。',
			options: {
				[RenderMode.Off]: '關閉',
				[RenderMode.Css]: 'CSS text-autospace（不插入字元，間距較窄）',
				[RenderMode.Pangu]: 'pangu.js（在顯示的文字中插入空白）',
			},
		},
		cssAutospace: {
			section: SECTION,
			public: true,
			type: SettingItemType.String,
			isEnum: true,
			value: 'normal',
			label: 'text-autospace 的值',
			description: '預覽區顯示方式為 CSS 時使用。依 CSS 規範，單獨寫 replace 就等於「normal 的間距規則 + replace」（寫成 normal replace 反而是不合法的值）。Chromium（Joplin 使用的瀏覽器核心）只支援 normal，不支援 replace，所以 replace 由外掛模擬：渲染時先移除中文與英文、數字之間原有的半形空白，再由 normal 加入較窄的自動間距，避免空白變成兩倍寬。只影響預覽，不會修改筆記。',
			options: CSS_AUTOSPACE_OPTIONS,
		},
		editorAutospace: {
			section: SECTION,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: 'Markdown 編輯器也顯示 text-autospace: normal 的間距',
			description: '會穿過 Markdown 標記判斷，例如 我**123**哈哈 的「我」和 **、** 和「哈」之間也有間距，標記隱藏時和預覽區一樣。只使用 normal，不模擬 replace：編輯時每個空白都要看得到，才分得出「中文 abc」（真的有空白）和「中文abc」（只有較窄的自動間距）。不會修改筆記。',
		},
		autospaceLang: {
			section: SECTION,
			public: true,
			type: SettingItemType.String,
			isEnum: true,
			value: 'auto',
			label: 'text-autospace 使用的語言（lang）',
			description: '套用到預覽區（CSS 方式）與 Markdown 編輯器。Chromium 依區塊的語言決定 \\ @ % & , . : ; ? 等符號旁要不要加間距（中文才加），兩邊使用同一個語言，顯示才會一致。',
			options: AUTOSPACE_LANG_OPTIONS,
		},
		joplinLocale: {
			section: SECTION,
			public: false,
			type: SettingItemType.String,
			value: '',
			label: 'Joplin locale (internal)',
		},
		spaceAroundInlineCode: {
			section: SECTION,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '在中文與 `行內程式碼` 之間加入空白',
		},
		confirmBeforeApply: {
			section: SECTION,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '寫入筆記前顯示確認視窗',
			description: '不在 Markdown 編輯器中時（無法用 Ctrl+Z 復原），一律會顯示確認視窗。',
		},
	});
}

joplin.plugins.register({
	onStart: async function() {
		await registerSettings();
		// The renderer can only read this plugin's settings: keep a copy of the UI language.
		await joplin.settings.setValue('joplinLocale', String((await joplin.settings.globalValue('locale')) ?? ''));

		await joplin.contentScripts.register(
			ContentScriptType.MarkdownItPlugin,
			MARKDOWN_IT_SCRIPT_ID,
			'./contentScripts/markdownIt.js',
		);
		await joplin.contentScripts.register(
			ContentScriptType.CodeMirrorPlugin,
			CODEMIRROR_SCRIPT_ID,
			'./contentScripts/codeMirror.js',
		);
		await joplin.contentScripts.onMessage(CODEMIRROR_SCRIPT_ID, async (message: { type?: string }) => {
			if (message && message.type === GET_EDITOR_STYLE_MESSAGE) return editorStyle();
			return null;
		});
		await joplin.settings.onChange(async (event: { keys: string[] }) => {
			if (event.keys.some(key => ['editorAutospace', 'autospaceLang', 'joplinLocale'].includes(key))) await pushEditorStyle();
		});

		await joplin.commands.register({
			name: APPLY_COMMAND,
			label: '盤古之白：替目前筆記加入空白',
			iconName: 'fas fa-text-width',
			execute: applyToCurrentNote,
		});

		// Mobile may not offer every UI entry point; a missing one must not stop the plugin from loading.
		try {
			await joplin.views.toolbarButtons.create('panguSpacingApplyButton', APPLY_COMMAND, ToolbarButtonLocation.EditorToolbar);
		} catch (error) {
			console.warn('pangu: toolbar button unavailable', error);
		}

		try {
			await joplin.views.menuItems.create('panguSpacingApplyMenuItem', APPLY_COMMAND, MenuItemLocation.Tools, { accelerator: 'CmdOrCtrl+Alt+P' });
		} catch (error) {
			console.warn('pangu: menu item unavailable', error);
		}
	},
});
