/**
 * JSON → TypeScript interfaces. Walks a parsed JSON value and emits one
 * interface per object shape, with optional fields where a key is missing
 * from some objects in an array, and union types for mixed arrays.
 * Pure functions; the component only parses the input and renders the output.
 */

export interface JsonToTsOptions {
  rootName?: string;
  indent?: number;
}

function toPascalCase(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9]+/g, " ").trim();
  if (cleaned === "") return "Item";
  const pascal = cleaned
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return /^[A-Za-z_]/.test(pascal) ? pascal : `T${pascal}`;
}

function isValidIdentifier(key: string): boolean {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key);
}

/**
 * Naive singular: "items" → "item", "categories" → "category",
 * "addresses" → "address", "class" stays "class". Only used for naming
 * the interface of an array's element type, so a wrong guess is cosmetic.
 */
function singularOf(name: string): string {
  if (/ies$/i.test(name) && name.length > 3) return `${name.slice(0, -3)}y`;
  if (/(ches|shes|xes|sses|zes)$/i.test(name)) return name.slice(0, -2);
  if (/s$/i.test(name) && !/ss$/i.test(name) && name.length > 1) return name.slice(0, -1);
  return name;
}

function fieldName(key: string): string {
  return isValidIdentifier(key) ? key : JSON.stringify(key);
}

function primitiveType(value: unknown): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    default:
      return "unknown";
  }
}

interface Collector {
  interfaces: Map<string, string>;
  usedNames: Set<string>;
}

function uniqueName(base: string, used: Set<string>): string {
  let name = base;
  let n = 2;
  while (used.has(name)) {
    name = `${base}${n}`;
    n++;
  }
  used.add(name);
  return name;
}

/** Infer the TS type of a value, registering interfaces as needed. */
function inferType(value: unknown, nameHint: string, out: Collector): string {
  if (value === null || typeof value !== "object") {
    return primitiveType(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "unknown[]";
    const itemTypes = new Set<string>();
    let objectShape: Record<string, unknown[]> | null = null;
    let objectCount = 0;
    for (const item of value) {
      if (item !== null && typeof item === "object" && !Array.isArray(item)) {
        objectCount++;
        objectShape ??= {};
        for (const [k, v] of Object.entries(item)) {
          (objectShape[k] ??= []).push(v);
        }
      } else {
        itemTypes.add(inferType(item, nameHint, out));
      }
    }
    if (objectShape !== null) {
      // An array of objects gets one interface named after the singular
      // field name: "items" → Item, not Items.
      const itemName = uniqueName(toPascalCase(singularOf(nameHint)), out.usedNames);
      emitInterface(itemName, objectShape, value.length, out);
      itemTypes.add(itemName);
      // Objects in the array that are not plain objects cannot occur here:
      // mixed object/primitive arrays are a union with the interface.
    }
    if (objectCount > 0 && objectCount < value.length) {
      // Mixed array: the interface above is one member of the union.
    }
    const types = [...itemTypes];
    if (types.length === 1) return `${types[0]}[]`;
    return `(${types.sort().join(" | ")})[]`;
  }
  const interfaceName = uniqueName(toPascalCase(nameHint), out.usedNames);
  const shape: Record<string, unknown[]> = {};
  for (const [k, v] of Object.entries(value)) shape[k] = [v];
  emitInterface(interfaceName, shape, 1, out);
  return interfaceName;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function emitInterface(
  name: string,
  shape: Record<string, unknown[]>,
  totalObjects: number,
  out: Collector,
): void {
  const lines: string[] = [`export interface ${name} {`];
  for (const [key, samples] of Object.entries(shape)) {
    const optional = samples.length < totalObjects;
    let type: string;
    if (samples.length > 1 && samples.every(isPlainObject)) {
      // Several objects for one key (e.g. items of an array): merge them
      // into a single interface instead of one per sample.
      type = inferType(samples, key, out);
    } else {
      const types = new Set<string>();
      for (const sample of samples) {
        types.add(inferType(sample, key, out));
      }
      const typeList = [...types].sort();
      type = typeList.length === 1 ? typeList[0] : typeList.join(" | ");
    }
    lines.push(`  ${fieldName(key)}${optional ? "?" : ""}: ${type};`);
  }
  lines.push("}");
  out.interfaces.set(name, lines.join("\n"));
}

/** Convert a JSON string (or already-parsed value) to TypeScript interfaces. */
export function jsonToTypeScript(
  input: string | unknown,
  options: JsonToTsOptions = {},
): string {
  const rootName = toPascalCase(options.rootName?.trim() || "Root");
  const indent = options.indent === 4 ? 4 : 2;
  let value: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (trimmed === "") {
      throw new Error("Paste some JSON first.");
    }
    try {
      value = JSON.parse(trimmed);
    } catch (e) {
      throw new Error(
        `Invalid JSON: ${e instanceof Error ? e.message : "could not parse"}. Fix the JSON and try again.`,
      );
    }
  }
  if (value === null || typeof value !== "object") {
    return `// Generated from JSON — edit as needed.\nexport type ${rootName} = ${primitiveType(value)};\n`;
  }
  const out: Collector = { interfaces: new Map(), usedNames: new Set() };
  const rootType = inferType(value, rootName, out);
  // Root interface should carry the requested name: rename if it differs.
  const header = "// Generated from JSON — edit as needed.";
  const bodies = [...out.interfaces.entries()].map(([name, body]) => {
    const fixed = name === rootType ? body.replace(/^export interface \S+/, `export interface ${rootName}`) : body;
    return fixed;
  });
  const joined = bodies.join("\n\n");
  const withIndent = indent === 2 ? joined : joined.replace(/^  /gm, "    ");
  return `${header}\n${withIndent}\n`;
}
