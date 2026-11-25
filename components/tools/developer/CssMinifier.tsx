"use client";

import { CodeMinifier } from "./CodeMinifier";

/**
 * CSS minifier workspace. The chrome, stats and safety notes live in the
 * shared CodeMinifier workbench, pre-set to CSS here.
 */
export function CssMinifier() {
  return <CodeMinifier kind="css" />;
}
