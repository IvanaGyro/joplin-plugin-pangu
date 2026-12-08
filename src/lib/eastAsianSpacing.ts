import { EAST_ASIAN_SPACING_RANGES as R } from './eastAsianSpacingData';

export type EastAsianSpacing = 'W' | 'N' | 'O';

const TYPES = ['W', 'N', 'C'] as const;

/**
 * UTR #59 East_Asian_Spacing value of a character, with "Conditional"
 * resolved the way Chromium does: Narrow when the block's language is a
 * Chinese language, Other otherwise.
 */
export function eastAsianSpacing(ch: string, isChinese: boolean): EastAsianSpacing {
	const cp = ch.codePointAt(0);
	let lo = 0;
	let hi = R.length / 3 - 1;
	while (lo <= hi) {
		const mid = (lo + hi) >> 1;
		if (cp < R[mid * 3]) hi = mid - 1;
		else if (cp > R[mid * 3 + 1]) lo = mid + 1;
		else {
			const type = TYPES[R[mid * 3 + 2]];
			return type === 'C' ? (isChinese ? 'N' : 'O') : type;
		}
	}
	return 'O';
}

/** Whether `text-autospace: normal` puts a gap between `a` and `b` (W next to N). */
export function autospaceBetween(a: string, b: string, isChinese: boolean): boolean {
	const ta = eastAsianSpacing(a, isChinese);
	const tb = eastAsianSpacing(b, isChinese);
	return (ta === 'W' && tb === 'N') || (ta === 'N' && tb === 'W');
}

/** Same test as Chromium's LayoutLocale::IsMacrolanguageChinese(): `zh`, `cmn`, `yue`... */
export function isChineseLanguage(lang: string | null | undefined): boolean {
	if (!lang) return false;
	const primary = lang.toLowerCase().split(/[-_]/)[0];
	return ['zh', 'cmn', 'cjy', 'cdo', 'cpx', 'czh', 'czo', 'gan', 'hak', 'hsn', 'lzh', 'mnp', 'nan', 'wuu', 'yue'].includes(primary);
}
