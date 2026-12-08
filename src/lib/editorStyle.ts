// What the Markdown editor (CodeMirror 6) gets from the plugin. Shared by the
// plugin (which reads the settings) and the CodeMirror content script.

export interface EditorAutospaceStyle {
	/** Whether the editor uses `text-autospace: normal`. */
	enabled: boolean;
	/**
	 * `lang` for the editor's content, so that the UTR #59 "conditional"
	 * characters (\ @ % ...) are spaced as in the viewer. '' = no language.
	 */
	lang: string;
}

/**
 * The attributes put on the editor's content element (`.cm-content`).
 *
 * Only `normal`, never the emulated `replace`: in the editor every space must
 * stay visible, so that `中文 abc` (a real space, full width) and `中文abc`
 * (only the narrower automatic gap) can be told apart and the cursor moves
 * over every character that is really there.
 */
export function editorAutospaceAttributes(style: EditorAutospaceStyle | null | undefined): Record<string, string> | null {
	if (!style || !style.enabled) return null;
	return { style: 'text-autospace: normal', lang: style.lang ?? '' };
}
