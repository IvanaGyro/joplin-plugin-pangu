// Setting keys and values shared by the plugin and its content scripts.

export const SECTION = 'panguSpacing';

export const RenderMode = {
	Off: 'off',
	Css: 'css',
	Pangu: 'pangu',
} as const;

/** Presets for the CSS `text-autospace` property (CSS Text Module Level 4). */
export const CSS_AUTOSPACE_PRESETS: Record<string, string> = {
	'normal': 'normal',
	'replace': 'replace（取代原有空白）',
	'insert': 'insert（只在沒有空白處加入）',
	'ideograph-alpha': 'ideograph-alpha（只處理漢字與英文字母）',
	'ideograph-numeric': 'ideograph-numeric（只處理漢字與數字）',
	'ideograph-alpha ideograph-numeric punctuation': 'ideograph-alpha ideograph-numeric punctuation',
	'ideograph-alpha ideograph-numeric punctuation replace': 'ideograph-alpha ideograph-numeric punctuation replace',
	'auto': 'auto（由瀏覽器決定）',
	'no-autospace': 'no-autospace（關閉）',
	'custom': '自訂（使用下方的自訂值）',
};

const ALLOWED_KEYWORDS = new Set([
	'normal', 'auto', 'no-autospace',
	'ideograph-alpha', 'ideograph-numeric', 'punctuation',
	'insert', 'replace',
]);

/**
 * Returns the value to use for `text-autospace`, or '' when it is invalid.
 * Only known keywords are accepted so that the setting cannot inject CSS.
 */
export function autospaceCssValue(preset: unknown, custom: unknown): string {
	const raw = preset === 'custom' ? String(custom ?? '') : String(preset ?? 'normal');
	const words = raw.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (!words.length || words.some(w => !ALLOWED_KEYWORDS.has(w))) return '';
	return words.join(' ');
}
