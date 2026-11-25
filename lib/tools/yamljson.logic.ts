/**
 * JSON <-> YAML conversion. The `yaml` library is loaded on demand so it only
 * ships to visitors who open this tool. Pure browser/Node code, no network.
 */

export const MAX_YAML_JSON_CHARS = 2_000_000;

function guard(text: string): void {
  if (text.trim() === "") throw new Error("Paste some text to convert.");
  if (text.length > MAX_YAML_JSON_CHARS) {
    throw new Error("The input is over 2 million characters. Split it into smaller parts.");
  }
}

function describeJsonError(e: unknown): string {
  const message = e instanceof Error ? e.message : "Invalid JSON.";
  return `Invalid JSON: ${message}`;
}

export async function jsonToYaml(text: string, indent = 2): Promise<string> {
  guard(text);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    throw new Error(describeJsonError(e));
  }
  const { stringify } = await import("yaml");
  // lineWidth 0 keeps long strings on one line instead of folding them.
  return stringify(value, { indent: clampIndent(indent), lineWidth: 0 });
}

export async function yamlToJson(text: string, indent = 2): Promise<string> {
  guard(text);
  const { parseAllDocuments } = await import("yaml");
  // merge: true resolves the common `<<: *anchor` merge keys (docker-compose, CI files).
  const docs = parseAllDocuments(text, { merge: true });
  for (const doc of docs) {
    if (doc.errors.length > 0) {
      throw new Error(`Invalid YAML: ${doc.errors[0].message.split("\n")[0]}`);
    }
  }
  const values = docs.map((d) => d.toJS({ maxAliasCount: 100 }) as unknown);
  const out = values.length <= 1 ? (values[0] ?? null) : values;
  return JSON.stringify(out, null, clampIndent(indent));
}

function clampIndent(n: number): number {
  return Math.min(8, Math.max(1, Math.round(n)));
}

/** Number of YAML documents in the text (separated by `---`). */
export async function countYamlDocuments(text: string): Promise<number> {
  const { parseAllDocuments } = await import("yaml");
  return parseAllDocuments(text).length;
}
