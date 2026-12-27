import { useRef, useState } from "react";
import { importDrafts } from "./recipeJSON";
import { describe } from "./describe";
import { required, type Recipe } from "./engine";
import { importRecipes } from "./storage";

export function ImportRecipe({
  names,
  refresh,
}: {
  names: string[];
  refresh: () => Promise<void>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [draft, set] = useState<Recipe[]>();
  const [error, fail] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  async function read(file: File) {
    wait(true);
    fail("");
    notify("");
    try {
      set(importDrafts(await file.text(), names));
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
      await importRecipes(recipes);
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
  const used = new Set(names);
  const conflicts = draft?.map((recipe) => {
    const name = recipe.name.trim();
    const duplicate = used.has(name);
    used.add(name);
    return duplicate;
  });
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
            submit(draft);
          }}
        >
          <h3>
            {bulk ? "Review " + draft.length + " imported recipes" : "Review imported recipe"}
          </h3>
          {draft.map((recipe, index) => (
            <div key={recipe.id}>
              <label>
                Recipe name
                <input
                  required
                  disabled={busy}
                  value={recipe.name}
                  onChange={(e) =>
                    set(
                      draft.map((item) =>
                        item === recipe ? { ...item, name: e.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              {conflicts?.[index] && (
                <p role="alert">This name is already in use. Choose another name.</p>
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
          ))}
          <p>
            Save {bulk ? "new copies" : "a new copy"} in this browser, including column names and
            filter values. Existing recipes stay unchanged.
          </p>
          <button
            type="submit"
            className="primary"
            disabled={busy || conflicts?.some(Boolean) || draft.some((r) => !r.name.trim())}
          >
            {bulk ? "Import " + draft.length + " recipes" : "Save imported recipe"}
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
