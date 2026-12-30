import { useRef, useState } from "react";
import { importDrafts, nextRecipeName } from "./recipeJSON";
import { describeStep } from "./describe";
import { required, type Recipe, type Step } from "./engine";
import { importRecipes } from "./storage";

const choices = [
  { value: "keep", label: "Keep both" },
  { value: "skip", label: "Skip" },
  { value: "replace", label: "Replace" },
] as const;
type Choice = (typeof choices)[number]["value"];
type Entry = {
  choice: Choice;
  target?: Recipe;
  recipe: Recipe;
  selected: boolean;
  original: string;
  customName?: string;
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
  const reserved = new Set(names);
  for (const entry of selectedEntries)
    if (entry.choice === "keep" && entry.customName?.trim()) reserved.add(entry.customName.trim());
  const suggestions = new Map<string, string>();
  for (const entry of selectedEntries) {
    if (entry.choice !== "keep" || entry.customName !== undefined) continue;
    const name = nextRecipeName(entry.original, reserved);
    suggestions.set(entry.recipe.id, name);
    reserved.add(name);
  }
  const matches = selectedEntries.filter((entry) => entry.target);
  const replacements = new Map<string, Recipe>();
  const included: Recipe[] = [];
  for (const { choice, recipe, target, customName } of selectedEntries) {
    if (choice === "skip") continue;
    if (choice === "replace" && target) {
      replacements.set(recipe.id, target);
      included.push({ ...recipe, name: target.name });
    } else
      included.push({ ...recipe, name: customName ?? suggestions.get(recipe.id) ?? recipe.name });
  }
  const used = new Set(names);
  const replacementCounts = new Map<string, number>();
  for (const target of replacements.values())
    replacementCounts.set(target.id, (replacementCounts.get(target.id) ?? 0) + 1);
  const repeated = new Map<string, number>();
  for (const entry of draft ?? [])
    repeated.set(entry.original, (repeated.get(entry.original) ?? 0) + 1);
  const conflicts = new Set<string>();
  for (const recipe of included) {
    const name = recipe.name.trim();
    if (replacements.has(recipe.id)) {
      const target = replacements.get(recipe.id);
      if (target && (replacementCounts.get(target.id) ?? 0) > 1) conflicts.add(recipe.id);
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
          {matches.length > 1 && (
            <fieldset className="bulk-conflicts" disabled={busy}>
              <legend>Apply to all {matches.length} selected conflicts</legend>
              {choices.map(({ value, label }) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={matches.every((entry) => entry.choice === value)}
                  onClick={() =>
                    set(
                      draft.map((entry) =>
                        entry.selected && entry.target ? { ...entry, choice: value } : entry,
                      ),
                    )
                  }
                >
                  {label}
                </button>
              ))}
              <small>You can still change individual choices below.</small>
            </fieldset>
          )}
          {draft.map((entry, index) => {
            const { recipe, selected, original, choice, target } = entry;
            const label =
              (repeated.get(original) ?? 0) > 1
                ? original + " · backup entry " + (index + 1)
                : original;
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
                    {label}
                  </label>
                )}
                {selected && target && (
                  <label>
                    Already saved · {label}
                    <select
                      aria-label={"Conflict for " + label}
                      disabled={busy}
                      value={choice}
                      onChange={(e) => edit(entry, { choice: e.target.value as Choice })}
                    >
                      {choices.map(({ value, label }) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {selected && choice === "keep" && (
                  <label>
                    Recipe name
                    <input
                      required
                      disabled={busy}
                      value={entry.customName ?? suggestions.get(recipe.id) ?? recipe.name}
                      onChange={(e) => edit(entry, { customName: e.target.value })}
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
                      : "Choose a unique recipe name. This name is already in use."}
                  </p>
                )}
                <details open={!bulk || choice === "replace"}>
                  <summary>{recipe.steps.length} steps · Review rules</summary>
                  <div className="rule-comparison">
                    {selected && choice === "replace" && target && (
                      <ReviewedRules label="Saved rules" recipe={target} compare={recipe.steps} />
                    )}
                    <ReviewedRules
                      label="Incoming rules"
                      recipe={recipe}
                      compare={choice === "replace" ? target?.steps : undefined}
                    />
                  </div>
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

function ReviewedRules({
  label,
  recipe,
  compare,
}: {
  label: string;
  recipe: Recipe;
  compare?: Step[];
}) {
  return (
    <section aria-label={label}>
      <h4>{label}</h4>
      <p>Required columns · {required(recipe.steps).join(", ")}</p>
      {recipe.excludeNewColumns && <p>Excludes new incoming columns.</p>}
      <ol>
        {recipe.steps.map((step, index) => (
          <li key={step.id}>
            {describeStep(step)}
            {compare &&
              (!compare[index] || describeStep(step) !== describeStep(compare[index])) && (
                <small>Differs at this position</small>
              )}
          </li>
        ))}
      </ol>
    </section>
  );
}
