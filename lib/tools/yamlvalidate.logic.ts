/**
 * YAML checking and tidying. The `yaml` library is loaded on demand so it only
 * ships to visitors who open this tool. Everything runs in the browser.
 */

export const MAX_YAML_CHARS = 2_000_000;
const MAX_ISSUES = 25;

export interface YamlIssue {
  severity: "error" | "warning";
  message: string;
  /** 1-based line, or null when the library gives no position. */
  line: number | null;
  column: number | null;
  code: string;
  /** 1-based document number in a stream separated by ---. */
  document: number;
}

export interface YamlReport {
  /** True when the text parsed with no errors. */
  valid: boolean;
  /** True when there is nothing to check (blank text or only comments). */
  empty: boolean;
  documents: number;
  issues: YamlIssue[];
  /** Kind of the first document's top level: mapping, sequence, scalar or null. */
  topLevel: "mapping" | "sequence" | "scalar" | "null" | null;
  /** Number of entries at the top level of the first document. */
  topLevelCount: number | null;
}

/** The library appends " at line 2, column 1:" to every message; the position is kept separately. */
function cleanMessage(raw: string): string {
  const first = raw.split("\n")[0] ?? raw;
  return first.replace(/\s+at line \d+, column \d+:?$/, "").replace(/:$/, "");
}

export async function validateYaml(text: string): Promise<YamlReport> {
  if (text.length > MAX_YAML_CHARS) {
    throw new Error("The input is over 2 million characters. Split it into smaller parts.");
  }
  if (text.trim() === "") return { valid: true, empty: true, documents: 0, issues: [], topLevel: null, topLevelCount: null };
  const { parseAllDocuments, isMap, isSeq, isScalar } = await import("yaml");
  const docs = parseAllDocuments(text, { merge: true });
  const issues: YamlIssue[] = [];
  let errors = 0;
  docs.forEach((doc, i) => {
    for (const e of doc.errors) {
      errors++;
      issues.push({ severity: "error", message: cleanMessage(e.message), line: e.linePos?.[0].line ?? null, column: e.linePos?.[0].col ?? null, code: e.code, document: i + 1 });
    }
    for (const w of doc.warnings) {
      issues.push({ severity: "warning", message: cleanMessage(w.message), line: w.linePos?.[0].line ?? null, column: w.linePos?.[0].col ?? null, code: w.code, document: i + 1 });
    }
    if (doc.errors.length === 0) {
      try {
        doc.toJS({ maxAliasCount: 100 });
      } catch (e) {
        errors++;
        const message = e instanceof Error ? e.message.split("\n")[0] : "The document could not be read.";
        issues.push({ severity: "error", message, line: null, column: null, code: "UNRESOLVED_ALIAS", document: i + 1 });
      }
    }
  });
  const first = docs[0];
  let topLevel: YamlReport["topLevel"] = null;
  let topLevelCount: number | null = null;
  const contents = first?.contents ?? null;
  if (first && first.errors.length === 0) {
    if (isMap(contents)) {
      topLevel = "mapping";
      topLevelCount = contents.items.length;
    } else if (isSeq(contents)) {
      topLevel = "sequence";
      topLevelCount = contents.items.length;
    } else if (isScalar(contents) && contents.value !== null) {
      topLevel = "scalar";
    } else {
      topLevel = "null";
    }
  }
  const onlyComments = errors === 0 && text.split("\n").every((l) => l.trim() === "" || l.trim().startsWith("#"));
  return {
    valid: errors === 0,
    empty: onlyComments,
    documents: docs.length,
    issues: issues.slice(0, MAX_ISSUES),
    topLevel,
    topLevelCount,
  };
}

export interface FormatOptions {
  indent: number;
  sortKeys: boolean;
}

/** Re-writes valid YAML with consistent indentation. Comments, anchors and document markers are kept. */
export async function formatYaml(text: string, o: FormatOptions): Promise<string> {
  if (text.trim() === "") throw new Error("Paste some YAML to format.");
  if (text.length > MAX_YAML_CHARS) throw new Error("The input is over 2 million characters. Split it into smaller parts.");
  const { parseAllDocuments, visit, isScalar } = await import("yaml");
  const docs = parseAllDocuments(text, { merge: true });
  for (const doc of docs) {
    if (doc.errors.length > 0) throw new Error(`Fix the errors first: ${cleanMessage(doc.errors[0].message)}.`);
  }
  const indent = Math.min(8, Math.max(2, Math.round(o.indent)));
  const keyText = (key: unknown) => String(isScalar(key) ? key.value : key);
  const out = docs.map((doc) => {
    if (o.sortKeys) {
      visit(doc, {
        Map(_key, map) {
          map.items.sort((a, b) => (keyText(a.key) < keyText(b.key) ? -1 : keyText(a.key) > keyText(b.key) ? 1 : 0));
        },
      });
    }
    // Later documents already begin with their own --- marker.
    const written = doc.toString({ indent, lineWidth: 0 });
    return written.endsWith("\n") ? written : written + "\n";
  });
  return out.join("");
}

/** Returns the line of text with a caret under the column, for showing where an error is. */
export function pointAtColumn(text: string, line: number, column: number): { text: string; caret: string } | null {
  const lines = text.split("\n");
  const raw = lines[line - 1];
  if (raw === undefined) return null;
  const clipped = raw.length > 120 ? raw.slice(0, 120) + "…" : raw;
  return { text: clipped, caret: " ".repeat(Math.max(0, Math.min(column - 1, 120))) + "^" };
}
