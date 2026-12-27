import type { Recipe } from "./engine";

export function recipeJSON({ version, name, sourceHeaders, steps }: Recipe) {
  return JSON.stringify({ version, name, sourceHeaders, steps }, null, 2);
}
