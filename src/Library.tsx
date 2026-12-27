import { useCallback, useEffect, useState } from "react";
import { type Recipe, required } from "./engine";
import { transact } from "./storage";

export function Library() {
  const [list, update] = useState<Recipe[]>([]);
  const [error, fail] = useState("");
  const refresh = useCallback(async () => {
    try {
      const recipes: Recipe[] = await transact("readonly", (store) => store.getAll());
      update(recipes.sort((a, b) => b.updated - a.updated));
      fail("");
    } catch (e) {
      fail(String(e));
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return (
    <section className="library">
      <h2>Saved recipes</h2>
      {error && <p role="alert">{error}</p>}
      {!list.length && !error && <p>Save steps from your first CSV to replay them here.</p>}
      {list.map((r) => (
        <article className="panel bar" key={r.id}>
          <div>
            <strong>{r.name}</strong>
            <small>
              {r.steps.length} steps · {new Date(r.updated).toLocaleString()}
            </small>
            <small>Requires {required(r.steps).join(", ")}</small>
          </div>
        </article>
      ))}
    </section>
  );
}
