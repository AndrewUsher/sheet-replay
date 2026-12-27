import { plan, type Recipe } from "./engine";
import { savedRecipe } from "./readRecipes";

export function recipeJSON({ version, name, sourceHeaders, steps }: Recipe) {
  return JSON.stringify({ version, name, sourceHeaders, steps }, null, 2);
}

export function parseRecipe(text: string): Recipe {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw Error("Choose a valid SheetReplay JSON file.");
  }
  if (!data || typeof data !== "object" || !("version" in data) || data.version !== 1)
    throw Error(
      "Missing or unsupported recipe version. Export a version 1 recipe from SheetReplay.",
    );
  const parsed = savedRecipe.safeParse({ ...data, id: crypto.randomUUID(), updated: 0 });
  if (!parsed.success) throw Error("Invalid recipe. Check the name and step settings.");
  const { sourceHeaders, steps } = parsed.data;
  if (sourceHeaders) {
    if (!sourceHeaders.length || new Set(sourceHeaders).size !== sourceHeaders.length)
      throw Error("Invalid source headers.");
    const { error } = plan(sourceHeaders, steps);
    if (error) throw Error(error);
  }
  return parsed.data;
}
