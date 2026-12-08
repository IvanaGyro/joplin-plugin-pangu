export interface TextChange {
	from: number;
	to: number;
	insert: string;
}

/**
 * Computes a small list of changes that turn `oldText` into `newText`.
 *
 * Pangu almost only inserts (or occasionally removes) spaces, so the texts
 * are walked in parallel and whitespace differences become individual
 * insertions/deletions. Anything else falls back to a single replacement of
 * the remaining differing range. Keeping changes small lets the editor keep
 * the cursor and scroll position where they were.
 */
export function diffText(oldText: string, newText: string): TextChange[] {
	if (oldText === newText) return [];

	let start = 0;
	const minLen = Math.min(oldText.length, newText.length);
	while (start < minLen && oldText[start] === newText[start]) start++;

	let oldEnd = oldText.length;
	let newEnd = newText.length;
	while (oldEnd > start && newEnd > start && oldText[oldEnd - 1] === newText[newEnd - 1]) {
		oldEnd--;
		newEnd--;
	}

	const changes: TextChange[] = [];
	let i = start;
	let j = start;
	while (i < oldEnd || j < newEnd) {
		if (i < oldEnd && j < newEnd && oldText[i] === newText[j]) {
			i++;
			j++;
			continue;
		}
		if (j < newEnd && /\s/.test(newText[j]) && (i >= oldEnd || oldText[i] !== newText[j])) {
			// Inserted whitespace
			let n = j;
			while (n < newEnd && /\s/.test(newText[n]) && !(i < oldEnd && oldText[i] === newText[n])) n++;
			changes.push({ from: i, to: i, insert: newText.slice(j, n) });
			j = n;
			continue;
		}
		if (i < oldEnd && /\s/.test(oldText[i])) {
			// Removed whitespace
			let n = i;
			while (n < oldEnd && /\s/.test(oldText[n]) && !(j < newEnd && oldText[n] === newText[j])) n++;
			changes.push({ from: i, to: n, insert: '' });
			i = n;
			continue;
		}
		// Not a whitespace-only difference: replace the rest in one go.
		changes.push({ from: i, to: oldEnd, insert: newText.slice(j, newEnd) });
		break;
	}

	return mergeAdjacent(changes);
}

function mergeAdjacent(changes: TextChange[]): TextChange[] {
	const out: TextChange[] = [];
	for (const c of changes) {
		const prev = out[out.length - 1];
		if (prev && prev.to === c.from) {
			prev.to = c.to;
			prev.insert += c.insert;
		} else {
			out.push({ ...c });
		}
	}
	return out;
}

export function applyChanges(text: string, changes: TextChange[]): string {
	let out = '';
	let pos = 0;
	for (const c of changes) {
		out += text.slice(pos, c.from) + c.insert;
		pos = c.to;
	}
	return out + text.slice(pos);
}
