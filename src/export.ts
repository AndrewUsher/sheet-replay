import code from "./engine.ts?standalone";
import type { Recipe } from "./engine";
export function moduleSource(recipe: Recipe) {
  return [
    code,
    "const recipe = " + JSON.stringify(recipe, null, 2) + ";",
    "export default function replay(headers, rows) {",
    "  const records = rows.map((_, i) => i + 2);",
    "  return run({ headers, rows, records }, recipe);",
    "}",
    "",
  ].join("\n");
}
