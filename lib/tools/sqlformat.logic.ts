/**
 * SQL formatting and minifying. Formatting uses the `sql-formatter` library,
 * loaded on demand; minifying is a small tokenizer that never touches the
 * inside of string literals or quoted identifiers.
 */

export type SqlDialect = "sql" | "mysql" | "mariadb" | "postgresql" | "sqlite" | "transactsql" | "plsql" | "bigquery";

export const SQL_DIALECTS: Array<{ value: SqlDialect; label: string }> = [
  { value: "sql", label: "Standard SQL" },
  { value: "mysql", label: "MySQL" },
  { value: "mariadb", label: "MariaDB" },
  { value: "postgresql", label: "PostgreSQL" },
  { value: "sqlite", label: "SQLite" },
  { value: "transactsql", label: "SQL Server (T-SQL)" },
  { value: "plsql", label: "Oracle (PL/SQL)" },
  { value: "bigquery", label: "BigQuery" },
];

export type KeywordCase = "upper" | "lower" | "preserve";

export const MAX_SQL_CHARS = 1_000_000;

export interface FormatOptions {
  dialect: SqlDialect;
  tabWidth: number;
  keywordCase: KeywordCase;
}

export async function formatSql(text: string, options: FormatOptions): Promise<string> {
  if (text.trim() === "") throw new Error("Paste some SQL to format.");
  if (text.length > MAX_SQL_CHARS) throw new Error("The SQL is over 1 million characters. Split it into smaller scripts.");
  const { format } = await import("sql-formatter");
  try {
    return format(text, {
      language: options.dialect,
      tabWidth: Math.min(8, Math.max(1, options.tabWidth)),
      keywordCase: options.keywordCase,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message.split("\n")[0] : "Could not parse the SQL.";
    throw new Error(`Could not format this SQL: ${message}`);
  }
}

/**
 * Removes comments and collapses whitespace. String literals ('...'),
 * quoted identifiers ("..." and `...`) and optimizer hints (/*+ ... *\/,
 * /*! ... *\/) are kept exactly as written.
 */
export function minifySql(text: string): string {
  if (text.trim() === "") throw new Error("Paste some SQL to minify.");
  const out: string[] = [];
  let plain = "";
  const flush = () => {
    if (plain === "") return;
    out.push(plain.replace(/\s+/g, " ").replace(/ ?([,();]) ?/g, "$1"));
    plain = "";
  };
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === "'" || ch === '"' || ch === "`") {
      flush();
      let j = i + 1;
      while (j < n) {
        if (text[j] === ch) {
          if (text[j + 1] === ch) {
            j += 2;
            continue;
          }
          break;
        }
        if (ch === "'" && text[j] === "\\") j++;
        j++;
      }
      out.push(text.slice(i, Math.min(j + 1, n)));
      i = j + 1;
    } else if (ch === "-" && next === "-") {
      const end = text.indexOf("\n", i);
      i = end === -1 ? n : end;
      plain += " ";
    } else if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? n : end + 2;
      const comment = text.slice(i, stop);
      if (/^\/\*[+!]/.test(comment)) {
        flush();
        out.push(comment);
      } else {
        plain += " ";
      }
      i = stop;
    } else {
      plain += ch;
      i++;
    }
  }
  flush();
  return out.join("").trim();
}

export interface SqlStats {
  statements: number;
  lines: number;
  characters: number;
}

export function sqlStats(sql: string): SqlStats {
  const stripped = sql.replace(/'(?:[^'\\]|\\.|'')*'/g, "''");
  const statements = stripped.split(";").filter((s) => s.trim() !== "").length;
  return { statements, lines: sql === "" ? 0 : sql.split("\n").length, characters: sql.length };
}
