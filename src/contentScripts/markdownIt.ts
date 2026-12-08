// Markdown-it content script: shows pangu spacing in the note viewer without
// changing the note itself.

import { removeAutospacedSpaces, spaceInlineChildren } from '../lib/tokenSpacing';
import { autospaceConfig } from '../lib/settings';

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
					for (const token of state.tokens) {
						if (config.replace && token.type === 'inline' && token.children) {
							removeAutospacedSpaces(token.children, { alpha: true, numeric: true });
						}
						if (token.level !== 0 || token.nesting !== 1 || BLOCK_SKIP.has(token.type)) continue;
						const style = token.attrGet('style');
						token.attrSet('style', `${style ? `${style.replace(/;?\s*$/, ';')} ` : ''}text-autospace: ${config.css};`);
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
