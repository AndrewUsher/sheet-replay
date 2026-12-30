import { ImportRecipe } from "./ImportRecipe";
import { libraryJSON, recipeJSON } from "./recipeJSON";
import guide from "../docs/javascript.md?url";
import { readRecipes } from "./readRecipes";
import { download } from "./Download";
import { moduleSource } from "./export";
import { useCallback, useEffect, useState } from "react";
import { type Recipe, required } from "./engine";
import { save, transact } from "./storage";

export function Library({
  replay,
  replayLabel = "Replay",
}: {
  replay: (recipe: Recipe) => void;
  replayLabel?: string;
}) {
  const [invalid, isolate] = useState<ReturnType<typeof readRecipes>["invalid"]>([]);
  const [list, update] = useState<Recipe[]>([]);
  const [error, fail] = useState("");
  const refresh = useCallback(async () => {
    try {
      const { valid: recipes, invalid } = readRecipes(
        await transact("readonly", (store) => store.getAll()),
      );
      isolate(invalid);
      update(recipes.sort((a, b) => b.updated - a.updated));
      fail("");
    } catch (e) {
      fail(String(e));
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  async function manage(r: Recipe, action: string) {
    try {
      if (action === "Delete") {
        if (!confirm("Delete " + r.name + "?")) return;
        await transact("readwrite", (store) => store.delete(r.id));
      } else {
        const copy = action === "Duplicate";
        const name = prompt("Recipe name", copy ? r.name + " copy" : r.name);
        if (name === null) return;
        await save({ ...r, id: copy ? crypto.randomUUID() : r.id, name });
      }
      await refresh();
    } catch (e) {
      fail(String(e));
    }
  }
  return (
    <section className="library">
      <h2>Saved recipes</h2>
      <button
        type="button"
        disabled={!list.length || !!error}
        onClick={() => download(libraryJSON(list), "sheet-replay-recipes.json", "application/json")}
      >
        Export all recipes
      </button>
      <ImportRecipe
        library={list}
        names={[...list, ...invalid].map((r) => r.name)}
        refresh={refresh}
      />
      {!!list.length && (
        <small>JSON backups include headers and filter values. Review before sharing.</small>
      )}
      {!!invalid.length && <p>Unsupported or damaged recipes are excluded from backups.</p>}
      {error && (
        <div role="alert">
          Local recipes unavailable. {error}. You can still edit and download CSVs.{" "}
          <button type="button" onClick={refresh}>
            Retry
          </button>
        </div>
      )}
      {!invalid.length && !list.length && !error && (
        <p>Save steps from your first CSV to replay them here.</p>
      )}
      {invalid.map((r) => (
        <article className="panel bar" key={String(r.id)}>
          {r.name} · Unsupported version or damaged recipe
          <button
            type="button"
            onClick={async () => {
              if (confirm("Delete " + r.name + "?"))
                try {
                  await transact("readwrite", (store) => store.delete(r.id));
                  await refresh();
                } catch (e) {
                  fail(String(e));
                }
            }}
          >
            Delete
          </button>
        </article>
      ))}
      {list.map((r) => (
        <article className="panel bar" key={r.id}>
          <div>
            <strong>{r.name}</strong>
            <small>
              {r.steps.length} steps · {new Date(r.updated).toLocaleString()}
            </small>
            <small>Requires {required(r.steps).join(", ")}</small>
          </div>
          <div>
            <button type="button" className="primary" onClick={() => replay(r)}>
              {replayLabel}
            </button>
            <details>
              <summary>Export recipe</summary>
              <p>
                Both formats include column names and filter values. Review them before sharing.
              </p>
              <button
                type="button"
                onClick={() => download(recipeJSON(r), r.name + ".json", "application/json")}
              >
                Download JSON
              </button>
              <small>Share or back up a recipe for SheetReplay.</small>
              <button
                type="button"
                onClick={() => download(moduleSource(r), r.name + ".mjs", "text/javascript")}
              >
                Download JavaScript
              </button>
              <small>Run the recipe in your own script.</small>
              <a href={guide} download="SheetReplay-JavaScript.md">
                Download usage guide
              </a>
            </details>
            {["Rename", "Duplicate", "Delete"].map((action) => (
              <button key={action} type="button" onClick={() => manage(r, action)}>
                {action}
              </button>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
