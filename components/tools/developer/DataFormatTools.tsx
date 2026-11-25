"use client";

import { htmlToMarkdown, type HtmlMdOptions } from "@/lib/tools/htmlmd.logic";
import { formatSql, minifySql, SQL_DIALECTS, type KeywordCase, type SqlDialect } from "@/lib/tools/sqlformat.logic";
import { jsonToYaml, yamlToJson } from "@/lib/tools/yamljson.logic";
import { TextTransform, type TransformMode, type TransformOption } from "../shared/TextTransform";

/* ------------------------------------------------------------ JSON <-> YAML */

const JSON_SAMPLE = `{
  "name": "acme",
  "version": 2,
  "private": true,
  "tags": ["tools", "browser"],
  "server": { "host": "localhost", "port": 8080 }
}`;

const YAML_SAMPLE = `# Application config
name: acme
version: 2
private: true
tags:
  - tools
  - browser
server:
  host: localhost
  port: 8080
`;

const JSON_YAML_MODES: TransformMode[] = [
  {
    id: "j2y",
    label: "JSON → YAML",
    inLabel: "JSON in",
    outLabel: "YAML out",
    inIcon: "braces",
    outIcon: "fileText",
    sample: JSON_SAMPLE,
    placeholder: '{ "name": "acme", "tags": ["a", "b"] }',
    outFile: "converted.yaml",
    outMime: "text/yaml",
    accept: ".json,.txt",
    run: (input, o) => jsonToYaml(input, Number(o.indent)),
  },
  {
    id: "y2j",
    label: "YAML → JSON",
    inLabel: "YAML in",
    outLabel: "JSON out",
    inIcon: "fileText",
    outIcon: "braces",
    sample: YAML_SAMPLE,
    placeholder: "name: acme\ntags:\n  - a\n  - b",
    outFile: "converted.json",
    outMime: "application/json",
    accept: ".yaml,.yml,.txt",
    run: (input, o) => yamlToJson(input, Number(o.indent)),
  },
];

const INDENT_OPTION: TransformOption = {
  key: "indent",
  label: "Indent",
  initial: "2",
  choices: [
    { value: "2", label: "2 spaces" },
    { value: "4", label: "4 spaces" },
    { value: "1", label: "1 space" },
  ],
};

export function JsonYamlConverter() {
  return (
    <TextTransform
      name="JSON and YAML converter"
      idPrefix="jy"
      modes={JSON_YAML_MODES}
      options={[INDENT_OPTION]}
      footnote="Conversion runs in this tab. Comments in YAML are not kept when converting to JSON, because JSON has no comments. A YAML file with several documents separated by --- becomes a JSON array."
    />
  );
}

/* --------------------------------------------------------------- SQL format */

const SQL_SAMPLE = `select u.id,u.name,count(o.id) as orders,sum(o.total) as revenue from users u left join orders o on o.user_id=u.id where u.created_at>='2026-01-01' and u.status in ('active','trial') group by u.id,u.name having count(o.id)>2 order by revenue desc limit 50;`;

const SQL_MODES: TransformMode[] = [
  {
    id: "format",
    label: "Format",
    inLabel: "SQL in",
    outLabel: "Formatted SQL",
    inIcon: "database",
    outIcon: "database",
    sample: SQL_SAMPLE,
    placeholder: "select * from users where id = 1",
    outFile: "formatted.sql",
    outMime: "text/plain",
    accept: ".sql,.txt",
    run: (input, o) => formatSql(input, { dialect: o.dialect as SqlDialect, tabWidth: Number(o.tab), keywordCase: o.kw as KeywordCase }),
  },
  {
    id: "minify",
    label: "Minify",
    inLabel: "SQL in",
    outLabel: "Minified SQL",
    inIcon: "database",
    outIcon: "database",
    sample: "-- active users\nSELECT id,\n       name\n  FROM users\n WHERE status = 'active' /* only live accounts */\n ORDER BY name;\n",
    placeholder: "SELECT id,\n       name\n  FROM users",
    outFile: "minified.sql",
    outMime: "text/plain",
    accept: ".sql,.txt",
    run: (input) => minifySql(input),
  },
];

const SQL_OPTIONS: TransformOption[] = [
  { key: "dialect", label: "Dialect", initial: "sql", choices: SQL_DIALECTS, modes: ["format"] },
  {
    key: "tab",
    label: "Indent",
    initial: "2",
    choices: [
      { value: "2", label: "2 spaces" },
      { value: "4", label: "4 spaces" },
    ],
    modes: ["format"],
  },
  {
    key: "kw",
    label: "Keywords",
    initial: "upper",
    choices: [
      { value: "upper", label: "UPPERCASE" },
      { value: "lower", label: "lowercase" },
      { value: "preserve", label: "As written" },
    ],
    modes: ["format"],
  },
];

export function SqlFormatter() {
  return (
    <TextTransform
      name="SQL formatter"
      idPrefix="sql"
      modes={SQL_MODES}
      options={SQL_OPTIONS}
      emptyHint="Paste a query on the left. It is formatted as you type."
      footnote="The formatter only changes whitespace and keyword case; it never rewrites your query and never connects to a database. Choose the right dialect for vendor-specific syntax."
    />
  );
}

/* --------------------------------------------------------- HTML -> Markdown */

const HTML_SAMPLE = `<h1>Release notes</h1>
<p>Version <strong>2.1</strong> adds <em>three</em> improvements. See the <a href="https://example.com/changelog">full changelog</a>.</p>
<ul>
  <li>Faster start-up</li>
  <li>New export options</li>
  <li><code>--dry-run</code> flag</li>
</ul>
<table>
  <thead><tr><th>Platform</th><th>Status</th></tr></thead>
  <tbody><tr><td>Web</td><td>Done</td></tr><tr><td>Mobile</td><td>Beta</td></tr></tbody>
</table>
<pre><code>npm install acme</code></pre>`;

const HTML_MODES: TransformMode[] = [
  {
    id: "h2m",
    label: "HTML → Markdown",
    inLabel: "HTML in",
    outLabel: "Markdown out",
    inIcon: "code",
    outIcon: "fileText",
    sample: HTML_SAMPLE,
    placeholder: "<h1>Title</h1>\n<p>Some <strong>bold</strong> text.</p>",
    outFile: "converted.md",
    outMime: "text/markdown",
    accept: ".html,.htm,.txt",
    run: (input, o) =>
      htmlToMarkdown(input, {
        heading: o.heading as HtmlMdOptions["heading"],
        bullet: o.bullet as HtmlMdOptions["bullet"],
        codeBlock: o.code as HtmlMdOptions["codeBlock"],
        gfm: o.gfm === "on",
      }),
  },
];

const HTML_OPTIONS: TransformOption[] = [
  {
    key: "heading",
    label: "Headings",
    initial: "atx",
    choices: [
      { value: "atx", label: "# Hash style" },
      { value: "setext", label: "Underline style" },
    ],
  },
  {
    key: "bullet",
    label: "Bullets",
    initial: "-",
    choices: [
      { value: "-", label: "Dash (-)" },
      { value: "*", label: "Asterisk (*)" },
      { value: "+", label: "Plus (+)" },
    ],
  },
  {
    key: "code",
    label: "Code blocks",
    initial: "fenced",
    choices: [
      { value: "fenced", label: "Fenced (```)" },
      { value: "indented", label: "Indented" },
    ],
  },
  {
    key: "gfm",
    label: "Tables & strikethrough",
    initial: "on",
    choices: [
      { value: "on", label: "On (GitHub style)" },
      { value: "off", label: "Off" },
    ],
  },
];

export function HtmlToMarkdown() {
  return (
    <TextTransform
      name="HTML to Markdown converter"
      idPrefix="h2m"
      modes={HTML_MODES}
      options={HTML_OPTIONS}
      emptyHint="Paste HTML on the left and the Markdown appears here."
      footnote="Scripts and styles are dropped. The HTML is parsed in a detached document, so nothing in it runs, and it never leaves your browser."
    />
  );
}
