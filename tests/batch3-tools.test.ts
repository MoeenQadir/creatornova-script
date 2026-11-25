import { describe, expect, it } from "vitest";
import { jsonToYaml, yamlToJson } from "@/lib/tools/yamljson.logic";
import { formatSql, minifySql, sqlStats } from "@/lib/tools/sqlformat.logic";
import { htmlToMarkdown } from "@/lib/tools/htmlmd.logic";
import { heicOutputName, isHeicName, uniqueName, validateHeicFiles, heicMime, heicQuality } from "@/lib/tools/heic.logic";

describe("json to yaml", () => {
  it("converts nested objects and arrays", async () => {
    const yaml = await jsonToYaml('{"name":"x","tags":["a","b"],"server":{"port":80}}');
    expect(yaml).toBe("name: x\ntags:\n  - a\n  - b\nserver:\n  port: 80\n");
  });
  it("respects the indent setting", async () => {
    const yaml = await jsonToYaml('{"a":{"b":1}}', 4);
    expect(yaml).toBe("a:\n    b: 1\n");
  });
  it("does not fold long strings", async () => {
    const long = "word ".repeat(60).trim();
    const yaml = await jsonToYaml(JSON.stringify({ text: long }));
    expect(yaml.trim().split("\n")).toHaveLength(1);
  });
  it("explains invalid JSON", async () => {
    await expect(jsonToYaml("{bad")).rejects.toThrow(/Invalid JSON/);
    await expect(jsonToYaml("   ")).rejects.toThrow(/Paste some text/);
  });
});

describe("yaml to json", () => {
  it("converts mappings, lists and scalars", async () => {
    const json = await yamlToJson("name: x\nversion: 2\nok: true\nnothing: null\ntags:\n  - a\n  - b\n");
    expect(JSON.parse(json)).toEqual({ name: "x", version: 2, ok: true, nothing: null, tags: ["a", "b"] });
  });
  it("drops comments and resolves anchors", async () => {
    const json = await yamlToJson("# hi\nbase: &b\n  a: 1\nchild:\n  <<: *b\n  c: 2\n");
    expect(JSON.parse(json).child).toEqual({ a: 1, c: 2 });
  });
  it("turns several documents into an array", async () => {
    const json = await yamlToJson("a: 1\n---\nb: 2\n");
    expect(JSON.parse(json)).toEqual([{ a: 1 }, { b: 2 }]);
  });
  it("reports invalid YAML with a message", async () => {
    await expect(yamlToJson("a: [1, 2\nb: 3")).rejects.toThrow(/Invalid YAML/);
  });
  it("round-trips through JSON", async () => {
    const original = { a: [1, 2, { b: "c" }], d: "text: with colon", e: null };
    const yaml = await jsonToYaml(JSON.stringify(original));
    expect(JSON.parse(await yamlToJson(yaml))).toEqual(original);
  });
});

describe("sql formatter", () => {
  it("puts clauses on their own lines and uppercases keywords", async () => {
    const out = await formatSql("select id,name from users where id=1 order by name", { dialect: "sql", tabWidth: 2, keywordCase: "upper" });
    expect(out).toContain("SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  id = 1\nORDER BY\n  name");
  });
  it("can keep keyword case as written", async () => {
    const out = await formatSql("select 1", { dialect: "sql", tabWidth: 2, keywordCase: "preserve" });
    expect(out.startsWith("select")).toBe(true);
  });
  it("supports dialect specific syntax", async () => {
    const out = await formatSql("select `a` from t limit 5", { dialect: "mysql", tabWidth: 4, keywordCase: "upper" });
    expect(out).toContain("`a`");
    expect(out).toContain("    `a`");
  });
  it("rejects empty input", async () => {
    await expect(formatSql("  ", { dialect: "sql", tabWidth: 2, keywordCase: "upper" })).rejects.toThrow();
  });
});

describe("sql minifier", () => {
  it("removes comments and collapses whitespace", () => {
    const out = minifySql("-- note\nSELECT id,\n       name\n  FROM users /* x */\n WHERE a = 1;\n");
    expect(out).toBe("SELECT id,name FROM users WHERE a = 1;");
  });
  it("leaves string literals and quoted identifiers untouched", () => {
    const out = minifySql("SELECT 'a  --  b',  \"my   col\"  FROM   t  WHERE x = 'it''s  ok'");
    expect(out).toBe("SELECT 'a  --  b',\"my   col\" FROM t WHERE x = 'it''s  ok'");
  });
  it("keeps optimizer hints", () => {
    expect(minifySql("SELECT /*+ INDEX(t i) */ * FROM t")).toContain("/*+ INDEX(t i) */");
  });
  it("counts statements without being fooled by semicolons in strings", () => {
    expect(sqlStats("select ';'; select 2;").statements).toBe(2);
  });
});

describe("html to markdown", () => {
  it("converts headings, emphasis, links and lists", async () => {
    const md = await htmlToMarkdown('<h1>Title</h1><p>A <strong>bold</strong> and <em>soft</em> <a href="https://e.com">link</a>.</p><ul><li>one</li><li>two</li></ul>');
    expect(md).toContain("# Title");
    expect(md).toContain("**bold**");
    expect(md).toContain("*soft*");
    expect(md).toContain("[link](https://e.com)");
    expect(md).toMatch(/-\s+one\n-\s+two/);
  });
  it("converts tables when GFM is on and not when off", async () => {
    const html = "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>";
    const on = await htmlToMarkdown(html, { heading: "atx", bullet: "-", codeBlock: "fenced", gfm: true });
    expect(on).toContain("| A | B |");
    expect(on).toContain("| --- | --- |");
    const off = await htmlToMarkdown(html, { heading: "atx", bullet: "-", codeBlock: "fenced", gfm: false });
    expect(off).not.toContain("| --- |");
  });
  it("drops scripts and styles", async () => {
    const md = await htmlToMarkdown("<p>Hi</p><script>alert(1)</script><style>p{color:red}</style>");
    expect(md).toBe("Hi");
  });
  it("honours heading and bullet options", async () => {
    const md = await htmlToMarkdown("<h2>Sub</h2><ul><li>x</li></ul>", { heading: "setext", bullet: "*", codeBlock: "fenced", gfm: false });
    expect(md).toContain("Sub\n---");
    expect(md).toMatch(/\*\s+x/);
  });
  it("renders fenced code blocks", async () => {
    const md = await htmlToMarkdown("<pre><code>npm i x</code></pre>");
    expect(md).toBe("```\nnpm i x\n```");
  });
});

describe("heic helpers", () => {
  it("recognises HEIC and HEIF names", () => {
    expect(isHeicName("IMG_0001.HEIC")).toBe(true);
    expect(isHeicName("a.heif")).toBe(true);
    expect(isHeicName("a.jpg")).toBe(false);
  });
  it("builds output names", () => {
    expect(heicOutputName("IMG_0001.HEIC", "jpg-90")).toBe("IMG_0001.jpg");
    expect(heicOutputName("holiday.photo.heic", "png")).toBe("holiday.photo.png");
    expect(heicOutputName(".heic", "jpg-75")).toBe("image.jpg");
  });
  it("maps output choices to MIME type and quality", () => {
    expect(heicMime("png")).toBe("image/png");
    expect(heicMime("jpg-75")).toBe("image/jpeg");
    expect(heicQuality("jpg-90")).toBe(0.9);
    expect(heicQuality("jpg-75")).toBe(0.75);
  });
  it("makes zip entry names unique", () => {
    const used = new Set<string>();
    expect(uniqueName("a.jpg", used)).toBe("a.jpg");
    expect(uniqueName("A.jpg", used)).toBe("A-2.jpg");
    expect(uniqueName("a.jpg", used)).toBe("a-3.jpg");
  });
  it("validates a batch", () => {
    expect(validateHeicFiles([])).toMatch(/at least one/);
    expect(validateHeicFiles([{ name: "a.png", size: 10 }])).toMatch(/not a .heic/);
    expect(validateHeicFiles([{ name: "a.heic", size: 0 }])).toMatch(/empty/);
    expect(validateHeicFiles([{ name: "a.heic", size: 10 }])).toBeNull();
    expect(validateHeicFiles(Array.from({ length: 21 }, (_, i) => ({ name: `${i}.heic`, size: 5 })))).toMatch(/at most/);
  });
});
