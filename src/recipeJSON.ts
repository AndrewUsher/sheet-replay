import { plan, type Recipe } from "./engine";
import { savedRecipe } from "./readRecipes";

function portable({ version, name, sourceHeaders, excludeNewColumns, steps }: Recipe) {
  return { version, name, sourceHeaders, excludeNewColumns, steps };
}
export function recipeJSON(recipe: Recipe) {
  return JSON.stringify(portable(recipe), null, 2);
}
export function libraryJSON(recipes: Recipe[]) {
  return JSON.stringify({ version: 1, recipes: recipes.map(portable) }, null, 2);
}

function decode(text: string) {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw Error("Choose a valid SheetReplay JSON file.");
  }
  return data;
}
function validate(data: unknown): Recipe {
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

export function parseRecipe(text: string) {
  return validate(decode(text));
}

export function nextRecipeName(original: string, used: ReadonlySet<string>) {
  let name = original;
  for (let i = 2; used.has(name); i++) name = original + " (" + i + ")";
  return name;
}

export function importDrafts(text: string, names: string[]) {
  const data = decode(text);
  let entries: unknown[];
  if (data && typeof data === "object" && "recipes" in data) {
    if (!("version" in data) || data.version !== 1) throw Error("Unsupported backup version.");
    if (!Array.isArray(data.recipes) || !data.recipes.length)
      throw Error("The backup contains no recipes.");
    entries = data.recipes;
  } else entries = [data];
  const used = new Set(names);
  return entries.map((entry, index) => {
    try {
      const recipe = validate(entry);
      const name = nextRecipeName(recipe.name, used);
      used.add(name);
      return { recipe: { ...recipe, name }, original: recipe.name };
    } catch (error) {
      throw Error(
        "Recipe " + (index + 1) + ": " + (error instanceof Error ? error.message : String(error)),
      );
    }
  });
}
