/**
 * Word-level text diff — LCS over whitespace-separated tokens.
 * Line diffs reuse diffLines/diffStats from pdfdiff.logic.ts.
 */

export type WordDiffType = "same" | "add" | "del";

export interface WordDiffRow {
  type: WordDiffType;
  text: string;
}

export const WORD_DIFF_CAP = 2000;

/** Split into word tokens (whitespace is the separator, not a token). */
export function tokenizeWords(text: string): string[] {
  return text.split(/\s+/).filter((t) => t !== "");
}

/** LCS word diff between two texts. Caps each side at WORD_DIFF_CAP tokens. */
export function diffWords(a: string, b: string): WordDiffRow[] {
  const A = tokenizeWords(a).slice(0, WORD_DIFF_CAP);
  const B = tokenizeWords(b).slice(0, WORD_DIFF_CAP);
  const m = A.length;
  const n = B.length;
  const dp: Uint32Array[] = [];
  for (let i = 0; i <= m; i++) dp.push(new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rows: WordDiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (A[i] === B[j]) {
      rows.push({ type: "same", text: A[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: "del", text: A[i] });
      i++;
    } else {
      rows.push({ type: "add", text: B[j] });
      j++;
    }
  }
  while (i < m) {
    rows.push({ type: "del", text: A[i] });
    i++;
  }
  while (j < n) {
    rows.push({ type: "add", text: B[j] });
    j++;
  }
  return rows;
}

export interface WordDiffStats {
  same: number;
  added: number;
  removed: number;
  identical: boolean;
}

export function wordDiffStats(rows: WordDiffRow[]): WordDiffStats {
  const same = rows.filter((r) => r.type === "same").length;
  const added = rows.filter((r) => r.type === "add").length;
  const removed = rows.filter((r) => r.type === "del").length;
  return { same, added, removed, identical: added === 0 && removed === 0 };
}
