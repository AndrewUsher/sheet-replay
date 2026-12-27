import { useRef, useState } from "react";
import { importDrafts } from "./recipeJSON";
import { describe } from "./describe";
import { required, type Recipe } from "./engine";
import { importRecipes } from "./storage";

type Choice = "keep" | "skip" | "replace";
type Entry = {
  choice: Choice;
  target?: Recipe;
  recipe: Recipe;
  selected: boolean;
  original: string;
};
export function ImportRecipe({
  library,
  names,
  refresh,
}: {
  library: Recipe[];
  names: string[];
  refresh: () => Promise<void>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [draft, set] = useState<Entry[]>();
  const [error, fail] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  async function read(file: File) {
    wait(true);
    fail("");
    notify("");
    try {
      set(
        importDrafts(await file.text(), names).map(({ recipe, original }) => ({
          recipe,
          original,
          choice: "keep",
          target: library.find((r) => r.name === original),
          selected: true,
        })),
      );
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  async function submit(recipes: Recipe[]) {
    wait(true);
    fail("");
    try {
      await importRecipes(recipes, replacements);
      await refresh();
      set(undefined);
      notify(
        recipes.length === 1
          ? "Imported " + recipes[0].name.trim()
          : "Imported " + recipes.length + " recipes",
      );
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  function edit(entry: Entry, changes: Partial<Entry>) {
    set((current) => current?.map((item) => (item === entry ? { ...item, ...changes } : item)));
  }
  const selectedEntries = (draft ?? []).filter((entry) => entry.selected);
  const replacements = new Map<string, Recipe>();
  const included: Recipe[] = [];
  for (const { choice, recipe, target } of selectedEntries) {
    if (choice === "skip") continue;
    if (choice === "replace" && target) {
      replacements.set(recipe.id, target);
      included.push({ ...recipe, name: target.name });
    } else included.push(recipe);
  }
  const used = new Set(names);
  const replacing = new Set<string>();
  const conflicts = new Set<string>();
  for (const recipe of included) {
    const name = recipe.name.trim();
    if (replacements.has(recipe.id)) {
      if (replacing.has(name)) conflicts.add(recipe.id);
      replacing.add(name);
    } else if (used.has(name)) conflicts.add(recipe.id);
    used.add(name);
  }
  const bulk = draft && draft.length > 1;
  return (
    <>
      <input
        hidden
        aria-label="Recipe JSON file"
        type="file"
        accept=".json,application/json"
        ref={picker}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) read(file);
        }}
      />
      {!draft && (
        <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
          Import recipe
        </button>
      )}
      {draft && (
        <form
          className="panel import"
          onSubmit={(e) => {
            e.preventDefault();
            submit(included);
          }}
        >
          <h3>
            {bulk ? "Review " + draft.length + " imported recipes" : "Review imported recipe"}
          </h3>
          {bulk && (
            <div className="bar">
              <strong>
                {selectedEntries.length} of {draft.length} selected
              </strong>
              <div>
                {[true, false].map((selected) => (
                  <button
                    type="button"
                    key={String(selected)}
                    disabled={busy}
                    onClick={() => set(draft.map((item) => ({ ...item, selected })))}
                  >
                    {selected ? "Select all" : "Clear selection"}
                  </button>
                ))}
              </div>
            </div>
          )}
          {draft.map((entry) => {
            const { recipe, selected, original, choice, target } = entry;
            return (
              <div key={recipe.id} className="import-entry">
                {bulk && (
                  <label>
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={busy}
                      onChange={(e) => edit(entry, { selected: e.target.checked })}
                    />
                    {original}
                  </label>
                )}
                {selected && target && (
                  <label>
                    Already saved · {original}
                    <select
                      aria-label={"Conflict for " + original}
                      disabled={busy}
                      value={choice}
                      onChange={(e) => edit(entry, { choice: e.target.value as Choice })}
                    >
                      <option value="keep">Keep both</option>
                      <option value="skip">Skip</option>
                      <option value="replace">Replace</option>
                    </select>
                  </label>
                )}
                {selected && choice === "keep" && (
                  <label>
                    Recipe name
                    <input
                      required
                      disabled={busy}
                      value={recipe.name}
                      onChange={(e) => edit(entry, { recipe: { ...recipe, name: e.target.value } })}
                    />
                  </label>
                )}
                {selected && choice === "replace" && (
                  <p>
                    Replace the saved steps in <strong>{original}</strong> with the steps below.
                  </p>
                )}
                {conflicts.has(recipe.id) && (
                  <p role="alert">
                    {choice === "replace"
                      ? "Only one entry can replace this recipe."
                      : "This name is already in use. Choose another name."}
                  </p>
                )}
                <details open={!bulk}>
                  <summary>{recipe.steps.length} steps · Review rules</summary>
                  <p>Required columns · {required(recipe.steps).join(", ")}</p>
                  <ol>
                    {recipe.steps.map((s) => (
                      <li key={s.id}>{describe(s)}</li>
                    ))}
                  </ol>
                </details>
              </div>
            );
          })}
          <p aria-live="polite">
            {included.length - replacements.size} new · {replacements.size} to replace ·{" "}
            {draft.length - included.length} skipped
          </p>
          <p>
            Recipes include column names and filter values.{" "}
            {replacements.size > 0
              ? "Replacing saved steps cannot be undone."
              : "Existing recipes stay unchanged."}
          </p>
          <button
            type="submit"
            className="primary"
            disabled={
              busy || !included.length || !!conflicts.size || included.some((r) => !r.name.trim())
            }
          >
            {bulk
              ? included.length === 1
                ? "Import 1 recipe"
                : "Import " + included.length + " recipes"
              : "Save imported recipe"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              set(undefined);
              fail("");
            }}
          >
            Cancel
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <output>{message}</output>}
    </>
  );
}
