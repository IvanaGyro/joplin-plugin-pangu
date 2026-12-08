// Setting keys and values shared by the plugin and its content scripts.

export const SECTION = 'panguSpacing';

export const RenderMode = {
	Off: 'off',
	Css: 'css',
	Pangu: 'pangu',
} as const;

/**
 * Options for the CSS mode.
 *
 * Chromium (and so Joplin) only supports `text-autospace: normal` and
 * `no-autospace`; `replace`, `insert`, `ideograph-alpha`... are not
 * implemented by any browser engine Joplin uses. `replace` is therefore
 * emulated by the plugin: existing spaces are removed while rendering and
 * `normal` adds the gap.
 */
export const CSS_AUTOSPACE_OPTIONS: Record<string, string> = {
	normal: 'normal（只在沒有空白的地方加入間距）',
	replace: 'replace（把原有的半形空白換成自動間距）',
};

export interface AutospaceConfig {
	/** Value for the CSS property. */
	css: string;
	/** Whether existing spaces must be removed while rendering (emulated `replace`). */
	replace: boolean;
}

export function autospaceConfig(value: unknown): AutospaceConfig {
	// Values saved by older versions (insert, ideograph-alpha...) fall back to normal.
	return { css: 'normal', replace: String(value ?? '').split(/\s+/).includes('replace') };
}
