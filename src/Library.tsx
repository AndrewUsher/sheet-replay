import { RecipeAction, type RecipeActionName } from "./RecipeAction";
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
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const visible = list.filter((recipe) => recipe.name.toLocaleLowerCase().includes(query));
  const visibleInvalid = invalid.filter((recipe) =>
    recipe.name.toLocaleLowerCase().includes(query),
  );
  const [error, fail] = useState("");
  const [action, setAction] = useState<{
    action: RecipeActionName;
    name: string;
    id: IDBValidKey;
    recipe?: Recipe;
  }>();
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const refreshId = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++refreshId.current;
    try {
      const { valid: recipes, invalid } = readRecipes(
        await transact("readonly", (store) => store.getAll()),
      );
      if (id !== refreshId.current) return;
      setLoaded(true);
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
  function closeAction() {
    setAction(undefined);
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      if (trigger.current?.isConnected) trigger.current.focus();
      else heading.current?.focus();
    });
  }
  return (
    <section className="library">
      <h2 tabIndex={-1} ref={heading}>
        Saved recipes
      </h2>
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
      {!!list.length && (
        <button
          type="button"
          disabled={!!error}
          onClick={() =>
            download(libraryJSON(list), "sheet-replay-recipes.json", "application/json")
          }
        >
          Export all recipes
        </button>
      )}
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
      {!loaded && !error && <output>Loading recipes…</output>}
      {loaded && !invalid.length && !list.length && !error && (
        <p>Save steps from your first CSV to replay them here.</p>
      )}
      {visibleInvalid.map((r) => (
        <article className="panel bar" key={String(r.id)}>
          {r.name} · Unsupported version or damaged recipe
          <button
            type="button"
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setAction({ action: "Delete", id: r.id, name: r.name });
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
              {r.steps.length} {r.steps.length === 1 ? "step" : "steps"}{" "}
              <span>{new Date(r.updated).toLocaleString()}</span>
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
            {(["Rename", "Duplicate", "Delete"] as const).map((action) => (
              <button
                key={action}
                type="button"
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  setAction({ action, id: r.id, name: r.name, recipe: r });
                }}
              >
                {action}
              </button>
            ))}
          </div>
        </article>
      ))}
      {action && (
        <RecipeAction
          action={action.action}
          name={action.name}
          close={closeAction}
          submit={async (name) => {
            if (action.action === "Delete") {
              await transact("readwrite", (store) => store.delete(action.id));
            } else if (action.recipe) {
              const copy = action.action === "Duplicate";
              await save(
                { ...action.recipe, id: copy ? crypto.randomUUID() : action.recipe.id, name },
                copy ? undefined : action.recipe,
              );
            }
            await refresh();
          }}
        />
      )}
    </section>
  );
}
