/**
 * Line diff for the stack editor: the unsaved-changes count and the Diff
 * view. Plain longest-common-subsequence over lines, which is fine for
 * compose files (a few hundred lines at most).
 */

export interface DiffLine {
    type: "same" | "add" | "remove";
    text: string;
    /** Line number in the old text (same and remove) */
    oldLine?: number;
    /** Line number in the new text (same and add) */
    newLine?: number;
}

/** Above this many cells the table gets too big; the texts are then compared as a whole */
const MAX_CELLS = 4_000_000;

/**
 * Split into lines, ignoring one trailing newline
 * @param text Text
 * @returns Lines
 */
function lines(text: string): string[] {
    if (text === "") {
        return [];
    }
    return text.replace(/\n$/, "").split("\n");
}

/**
 * Diff two texts line by line
 * @param before Old text
 * @param after New text
 * @returns Lines in order, each kept, added or removed
 */
export function diffLines(before: string, after: string): DiffLine[] {
    const a = lines(before);
    const b = lines(after);
    const n = a.length;
    const m = b.length;

    if (n * m > MAX_CELLS) {
        if (before === after) {
            return a.map((text, i) => ({ type: "same",
                text,
                oldLine: i + 1,
                newLine: i + 1 }));
        }
        return [
            ...a.map((text, i): DiffLine => ({ type: "remove",
                text,
                oldLine: i + 1 })),
            ...b.map((text, i): DiffLine => ({ type: "add",
                text,
                newLine: i + 1 })),
        ];
    }

    // lcs[i][j]: length of the common subsequence of a[i..] and b[j..]
    const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
        }
    }

    const result: DiffLine[] = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
        if (a[i] === b[j]) {
            result.push({ type: "same",
                text: a[i],
                oldLine: i + 1,
                newLine: j + 1 });
            i++;
            j++;
        } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
            result.push({ type: "remove",
                text: a[i],
                oldLine: i + 1 });
            i++;
        } else {
            result.push({ type: "add",
                text: b[j],
                newLine: j + 1 });
            j++;
        }
    }
    for (; i < n; i++) {
        result.push({ type: "remove",
            text: a[i],
            oldLine: i + 1 });
    }
    for (; j < m; j++) {
        result.push({ type: "add",
            text: b[j],
            newLine: j + 1 });
    }
    return result;
}

/**
 * Number of changes: per run of changed lines, the larger of lines removed
 * and lines added, so editing one line counts once
 * @param diff Result of diffLines()
 * @returns Changes
 */
export function countChanges(diff: DiffLine[]): number {
    let count = 0;
    let added = 0;
    let removed = 0;
    for (const line of [ ...diff, { type: "same",
        text: "" } as DiffLine ]) {
        if (line.type === "add") {
            added++;
        } else if (line.type === "remove") {
            removed++;
        } else {
            count += Math.max(added, removed);
            added = 0;
            removed = 0;
        }
    }
    return count;
}

/** A diff line, or a marker for unchanged lines left out */
export type DiffRow = DiffLine | { type: "skip"; count: number };

/**
 * Keep only the changes and a few unchanged lines around them
 * @param diff Result of diffLines()
 * @param context Unchanged lines to keep on each side of a change
 * @returns Rows to show
 */
export function withContext(diff: DiffLine[], context = 3): DiffRow[] {
    const keep = diff.map(() => false);
    diff.forEach((line, index) => {
        if (line.type !== "same") {
            for (let k = Math.max(0, index - context); k <= Math.min(diff.length - 1, index + context); k++) {
                keep[k] = true;
            }
        }
    });

    const rows: DiffRow[] = [];
    let skipped = 0;
    diff.forEach((line, index) => {
        if (keep[index]) {
            if (skipped > 0) {
                rows.push({ type: "skip",
                    count: skipped });
                skipped = 0;
            }
            rows.push(line);
        } else {
            skipped++;
        }
    });
    if (skipped > 0 && rows.length > 0) {
        rows.push({ type: "skip",
            count: skipped });
    }
    return rows;
}
