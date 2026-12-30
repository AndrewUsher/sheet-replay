import { ImportRecipe } from "./ImportRecipe";
import { libraryJSON, recipeJSON } from "./recipeJSON";
import guide from "../docs/javascript.md?url";
import { readRecipes } from "./readRecipes";
import { download } from "./Download";
import { moduleSource } from "./export";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Recipe, required } from "./engine";
import { save, transact, watchLibrary } from "./storage";

export function Library({
  replay,
  replayLabel = "Replay",
}: {
  replay: (recipe: Recipe) => void;
  replayLabel?: string;
}) {
  const [invalid, isolate] = useState<ReturnType<typeof readRecipes>["invalid"]>([]);
  const [list, update] = useState<Recipe[]>([]);
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const visible = list.filter((recipe) => recipe.name.toLocaleLowerCase().includes(query));
  const visibleInvalid = invalid.filter((recipe) =>
    recipe.name.toLocaleLowerCase().includes(query),
  );
  const [error, fail] = useState("");
  const [actionError, failAction] = useState<{ id: IDBValidKey; message: string }>();
  const refreshId = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++refreshId.current;
    try {
      const { valid: recipes, invalid } = readRecipes(
        await transact("readonly", (store) => store.getAll()),
      );
      if (id !== refreshId.current) return;
      isolate(invalid);
      update(recipes.sort((a, b) => b.updated - a.updated));
      fail("");
    } catch (e) {
      if (id === refreshId.current) fail(String(e));
    }
  }, []);
  useEffect(() => {
    const unsubscribe = watchLibrary(refresh);
    refresh();
    return () => {
      unsubscribe();
      refreshId.current++;
    };
  }, [refresh]);
  async function manage(r: Recipe, action: string) {
    failAction(undefined);
    try {
      if (action === "Delete") {
        if (!confirm("Delete " + r.name + "?")) return;
        await transact("readwrite", (store) => store.delete(r.id));
      } else {
        const copy = action === "Duplicate";
        const name = prompt("Recipe name", copy ? r.name + " copy" : r.name);
        if (name === null) return;
        await save({ ...r, id: copy ? crypto.randomUUID() : r.id, name }, copy ? undefined : r);
      }
      await refresh();
    } catch (e) {
      failAction({ id: r.id, message: String(e) });
    }
  }
  return (
    <section className="library">
      <h2>Saved recipes</h2>
      {(list.length > 0 || invalid.length > 0) && (
        <>
          <label>
            Search saved recipes
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {search && (
            <button type="button" onClick={() => setSearch("")}>
              Clear search
            </button>
          )}
        </>
      )}
      {query && !visible.length && !visibleInvalid.length && (
        <output>No recipes match your search.</output>
      )}
      {query && !!list.length && (
        <small>Export all recipes includes recipes hidden by search.</small>
      )}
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
      {visibleInvalid.map((r) => (
        <article className="panel bar" key={String(r.id)}>
          {r.name} · Unsupported version or damaged recipe
          {actionError?.id === r.id && <p role="alert">{actionError?.message}</p>}
          <button
            type="button"
            onClick={async () => {
              if (confirm("Delete " + r.name + "?"))
                try {
                  await transact("readwrite", (store) => store.delete(r.id));
                  await refresh();
                } catch (e) {
                  failAction({ id: r.id, message: String(e) });
                }
            }}
          >
            Delete
          </button>
        </article>
      ))}
      {visible.map((r) => (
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
            {actionError?.id === r.id && <p role="alert">{actionError?.message}</p>}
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
