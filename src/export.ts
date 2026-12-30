import code from "./engine.ts?standalone";
import type { Recipe } from "./engine";
export function moduleSource({ version, sourceHeaders, excludeNewColumns, steps }: Recipe) {
  return [
    code,
    "const recipe = " +
      JSON.stringify({ version, sourceHeaders, excludeNewColumns, steps }, null, 2) +
      ";",
    "export default function replay(headers, rows) {",
    "  return runRows(headers, rows, recipe);",
    "}",
    "",
  ].join("\n");
}
