/**
 * Minimal ambient declarations for mammoth 1.13.0 — the package ships
 * lib/index.d.ts but no "types" field, so TypeScript cannot find it.
 * Mirrors the real API surface used by WordViewer (convertToHtml only,
 * plus extractRawText for completeness).
 */
declare module "mammoth" {
  export interface MammothMessage {
    type: "warning" | "error";
    message: string;
  }

  export interface MammothResult {
    value: string;
    messages: MammothMessage[];
  }

  export interface MammothOptions {
    styleMap?: string | string[];
    includeEmbeddedStyleMap?: boolean;
    includeDefaultStyleMap?: boolean;
    ignoreEmptyParagraphs?: boolean;
    idPrefix?: string;
  }

  const mammoth: {
    convertToHtml: (
      input: { arrayBuffer: ArrayBuffer },
      options?: MammothOptions,
    ) => Promise<MammothResult>;
    extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<MammothResult>;
  };

  export default mammoth;
}
