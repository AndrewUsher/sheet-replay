import { useRef, useState } from "react";
import { parseRecipe } from "./recipeJSON";
import { describe } from "./describe";
import { required, type Recipe } from "./engine";
import { save } from "./storage";

export function ImportRecipe({
  names,
  refresh,
}: {
  names: string[];
  refresh: () => Promise<void>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [draft, set] = useState<Recipe>();
  const [error, fail] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  async function read(file: File) {
    wait(true);
    fail("");
    notify("");
    try {
      const recipe = parseRecipe(await file.text());
      let name = recipe.name;
      for (let i = 2; names.includes(name); i++) name = recipe.name + " (" + i + ")";
      set({ ...recipe, name });
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  async function submit(recipe: Recipe) {
    wait(true);
    fail("");
    try {
      const saved = await save(recipe);
      await refresh();
      set(undefined);
      notify("Imported " + saved.name);
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  const duplicate = draft && names.includes(draft.name.trim());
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
          <h3>Review imported recipe</h3>
          <label>
            Recipe name
            <input
              required
              value={draft.name}
              onChange={(e) => set({ ...draft, name: e.target.value })}
            />
          </label>
          {duplicate && <p role="alert">This name is already in use. Choose another name.</p>}
          <p>Required columns · {required(draft.steps).join(", ")}</p>
          <ol>
            {draft.steps.map((s) => (
              <li key={s.id}>{describe(s)}</li>
            ))}
          </ol>
          <p>Save a new copy in this browser, including column names and filter values.</p>
          <button
            type="submit"
            className="primary"
            disabled={busy || duplicate || !draft.name.trim()}
          >
            Save imported recipe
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
