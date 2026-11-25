"use client";

import { CodeMinifier } from "./CodeMinifier";

/**
 * JavaScript minifier workspace. The chrome, stats and safety notes live in
 * the shared CodeMinifier workbench, pre-set to JavaScript here.
 */
export function JsMinifier() {
  return <CodeMinifier kind="js" />;
}
