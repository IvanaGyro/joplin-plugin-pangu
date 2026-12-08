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
 *
 * The spec's grammar is `normal | <autospace> | auto`, where `<autospace>`
 * combines `ideograph-alpha || ideograph-numeric || punctuation` with
 * `insert | replace`; `replace` on its own means "the normal rules + replace",
 * and `normal replace` is not a valid value.
 */
export const CSS_AUTOSPACE_OPTIONS: Record<string, string> = {
	normal: 'normal（只在沒有空白的地方加入間距）',
	replace: 'replace（= normal 的規則，並把原有的半形空白換成自動間距）',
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

/** Language given to the viewer's blocks and to the Markdown editor (`lang` attribute). */
export const AUTOSPACE_LANG_OPTIONS: Record<string, string> = {
	auto: '跟隨 Joplin 介面語言',
	'zh-TW': '中文（台灣）zh-TW',
	'zh-HK': '中文（香港）zh-HK',
	'zh-CN': '中文（中國）zh-CN',
	ja: '日文 ja',
	ko: '韓文 ko',
	none: '不指定',
};

/** Resolves the `autospaceLang` setting ('' = no language); `joplinLocale` is Joplin's `locale` setting (e.g. `zh_TW`). */
export function resolveAutospaceLang(autospaceLang: unknown, joplinLocale: unknown): string {
	const value = String(autospaceLang ?? 'auto');
	if (value === 'none') return '';
	if (value === 'auto') return String(joplinLocale ?? '').replace(/_/g, '-');
	return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(value) ? value : '';
}
