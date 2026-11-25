/**
 * Word Editor page-style canvas tests: top-level block splitting
 * (including Word's attribute-carrying self-closing paragraphs), docx →
 * canvas HTML mapping, editable-table rendering and the canvas → docx
 * round-trip.
 */
import { describe, expect, it } from "vitest";
import {
  docxToCanvasHtml,
  parseTable,
  serializeDocxBody,
  splitBody,
  type CanvasNode,
} from "@/lib/tools/wordedit.logic";

const XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
  `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Report & Notes</w:t></w:r></w:p>` +
  `<w:p w:rsidR="00A1" w:rsidRDefault="00A1"/>` +
  `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="4000"/><w:gridCol w:w="4000"/></w:tblGrid>` +
  `<w:tr><w:tc><w:tcPr><w:tcW w:w="4000"/></w:tcPr><w:p><w:r><w:t>Cell A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Cell B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>` +
  `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Bold</w:t></w:r><w:r><w:t> and </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>italic</w:t></w:r></w:p>` +
  `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>` +
  `</w:body></w:document>`;

const MERGED_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
  `<w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>Spanned</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hidden</w:t></w:r></w:p></w:tc></w:tr></w:tbl>` +
  `</w:body></w:document>`;

describe("splitBody", () => {
  it("keeps table paragraphs inside their table block", () => {
    const { blocks } = splitBody(XML);
    expect(blocks.map((b) => b.kind)).toEqual(["p", "p", "tbl", "p", "other"]);
    expect(blocks[2].xml).toContain("Cell A");
    expect(blocks[2].xml).toContain("Cell B");
    expect(blocks[4].xml).toContain("sectPr");
  });

  it("handles attribute-carrying self-closing paragraphs from real Word files", () => {
    // Word emits <w:p w:rsidR="…" w:rsidRDefault="…"/> constantly; a
    // splitter that misses them throws "unclosed block".
    const { blocks } = splitBody(XML);
    expect(blocks[1].xml).toContain('w:rsidR="00A1"');
    expect(blocks).toHaveLength(5);
  });
});

describe("docxToCanvasHtml", () => {
  it("maps styles to headings, alignment to inline style", () => {
    const { html, paragraphCount } = docxToCanvasHtml(XML);
    expect(paragraphCount).toBe(3);
    expect(html).toContain('<h1 data-doc="1"');
    expect(html).toContain("Report &amp; Notes");
    expect(html).toContain('style="text-align:center"');
    // Self-closing runs render as bold elements.
    expect(html).toContain("<b>Bold</b>");
  });

  it("renders simple tables as editable and merged-cell tables as locked", () => {
    const { html, tableCount, lockedCount } = docxToCanvasHtml(XML);
    expect(tableCount).toBe(1);
    expect(lockedCount).toBe(0);
    expect(html).toContain('class="docTable"');
    expect(html).toContain("Cell A");

    const merged = docxToCanvasHtml(MERGED_XML);
    expect(merged.tableCount).toBe(0);
    expect(merged.lockedCount).toBe(1);
    expect(merged.html).toContain("docLocked");
  });
});

describe("serializeDocxBody round-trip", () => {
  it("rebuilds the document from canvas nodes with text and formatting intact", () => {
    const { blocks } = splitBody(XML);
    const nodes: CanvasNode[] = [
      {
        type: "block",
        block: {
          tag: "h1",
          align: null,
          origPpr: '<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>',
          dirty: false,
          inlineHtml: "Report & Notes",
        },
      },
      { type: "locked", blockIndex: blocks.findIndex((b) => b.kind === "other") },
      {
        type: "table",
        table: {
          tblIndex: blocks.findIndex((b) => b.kind === "tbl"),
          tblPr: '<w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>',
          tblGrid: '<w:tblGrid><w:gridCol w:w="4000"/><w:gridCol w:w="4000"/></w:tblGrid>',
          rows: [
            {
              trPr: "",
              cells: [
                { tcPr: '<w:tcPr><w:tcW w:w="4000"/></w:tcPr>', inlineHtml: "Cell A" },
                { tcPr: "", inlineHtml: "<b>Cell B</b>" },
              ],
            },
          ],
        },
      },
      {
        type: "block",
        block: {
          tag: "p",
          align: "center",
          origPpr: '<w:pPr><w:jc w:val="center"/></w:pPr>',
          dirty: false,
          inlineHtml: "<b>Bold</b> and <i>italic</i>",
        },
      },
    ];
    const out = serializeDocxBody(XML, nodes);
    expect(out).toContain("Report &amp; Notes");
    expect(out).toContain("Cell A");
    expect(out).toContain("<w:b/>");
    expect(out).toContain("sectPr");
    expect(out).toContain("<w:tblGrid>");
    // Untouched paragraph keeps its original pPr.
    expect(out).toContain('<w:jc w:val="center"/>');
    // Round-trip: re-parsing yields the same block kinds.
    expect(docxToCanvasHtml(out).tableCount).toBe(1);
  });

  it("parses merged-cell tables as locked so their structure is never corrupted", () => {
    const parsed = parseTable(
      '<w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
    );
    expect(parsed.editable).toBe(false);
    expect(parsed.reason).toBe("merged cells");
  });
});
