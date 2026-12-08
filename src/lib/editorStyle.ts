// What the Markdown editor (CodeMirror 6) gets from the plugin. Shared by the
// plugin (which reads the settings) and the CodeMirror content script.

import { isChineseLanguage } from './eastAsianSpacing';

export interface EditorAutospaceStyle {
	/** Whether the editor shows the `text-autospace: normal` gaps. */
	enabled: boolean;
	/**
	 * The language used for the UTR #59 "conditional" characters (\ @ % ...),
	 * the same as the viewer's `lang`. '' = no language.
	 */
	lang: string;
}

export interface EditorAutospaceConfig {
	isChinese: boolean;
}

/**
 * Only `normal`, never the emulated `replace`: in the editor every space must
 * stay visible, so that `中文 abc` (a real space, full width) and `中文abc`
 * (only the narrower automatic gap) can be told apart and the cursor moves
 * over every character that is really there.
 */
export function editorAutospaceConfig(style: EditorAutospaceStyle | null | undefined): EditorAutospaceConfig | null {
	if (!style || !style.enabled) return null;
	return { isChinese: isChineseLanguage(style.lang ?? '') };
}
