// Markdown-it content script: shows pangu spacing in the note viewer without
// changing the note itself.

import { removeAutospacedSpaces, spaceInlineChildren } from '../lib/tokenSpacing';
import { autospaceConfig, resolveAutospaceLang } from '../lib/settings';
import { isChineseLanguage } from '../lib/eastAsianSpacing';

/* eslint-disable @typescript-eslint/no-explicit-any -- markdown-it objects */

const BLOCK_SKIP = new Set(['fence', 'code_block', 'html_block', 'math_block']);

export default (_context: { contentScriptId: string }) => {
	return {
		plugin: (markdownIt: any, pluginOptions: any) => {
			const setting = (key: string): any => {
				try {
					return pluginOptions && pluginOptions.settingValue ? pluginOptions.settingValue(key) : undefined;
				} catch (error) {
					return undefined;
				}
			};

			markdownIt.core.ruler.push('pangu_spacing', (state: any) => {
				// The Rich Text editor renders with `bodyOnly`, and whatever it shows ends
				// up being saved back to the note, so only touch the viewer.
				if (pluginOptions && pluginOptions.bodyOnly) return;

				const mode = setting('renderMode');
				if (mode === 'css') {
					const config = autospaceConfig(setting('cssAutospace'));
					// The Markdown editor lives in Joplin's main window, whose <html> has
					// lang = the UI language, while the viewer is an iframe without lang.
					// Chromium resolves the UTR #59 "conditional" characters (\ @ % ...)
					// from the block's language, so give the viewer's blocks the same lang.
					const lang = resolveAutospaceLang(setting('autospaceLang'), setting('joplinLocale'));
					const isChinese = isChineseLanguage(lang);
					for (const token of state.tokens) {
						if (config.replace && token.type === 'inline' && token.children) {
							removeAutospacedSpaces(token.children, { isChinese });
						}
						if (token.level !== 0 || token.nesting !== 1 || BLOCK_SKIP.has(token.type)) continue;
						const style = token.attrGet('style');
						token.attrSet('style', `${style ? `${style.replace(/;?\s*$/, ';')} ` : ''}text-autospace: ${config.css};`);
						if (lang && !token.attrGet('lang')) token.attrSet('lang', lang);
					}
				} else if (mode === 'pangu') {
					const opts = { spaceAroundInlineCode: setting('spaceAroundInlineCode') !== false };
					for (const token of state.tokens) {
						if (token.type !== 'inline' || !token.children || !token.children.length) continue;
						token.children = spaceInlineChildren(
							token.children,
							(content: string) => {
								const t = new state.Token('text', '', 0);
								t.content = content;
								return t;
							},
							opts,
						);
					}
				}
			});
		},
		assets: () => [] as any[],
	};
};
