import type { Recipe } from "./engine";
export function transact<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("sheet-replay", 1);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore("recipes", { keyPath: "id" });
      store.createIndex("name", "name", { unique: true });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("recipes", mode);
        const request = operation(tx.objectStore("recipes"));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () =>
          reject(
            tx.error?.name === "ConstraintError" ? Error("Choose a unique Recipe name") : tx.error,
          );
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
export async function save(recipe: Recipe) {
  const name = recipe.name.trim();
  if (!name || !recipe.steps.length) throw Error("Add a name and at least one step");
  const saved = { ...recipe, name, updated: Date.now() };
  await transact("readwrite", (store) => store.put(saved));
  return saved;
}

// Check the reviewed identity and revision inside the same transaction as the writes.
export async function importRecipes(recipes: Recipe[], replacements: ReadonlyMap<string, Recipe>) {
  const updated = Date.now();
  const copies = recipes.map((r) => ({ ...r, name: r.name.trim(), updated }));
  if (!copies.length || copies.some((r) => !r.name || !r.steps.length))
    throw Error("Each recipe needs a name and steps.");
  let stale = false;
  try {
    await transact("readwrite", (store) => {
      const request = store.getAll();
      request.onsuccess = () => {
        const existing = new Map(request.result.map((r: Recipe) => [r.id, r]));
        for (const copy of copies) {
          const target = replacements.get(copy.id);
          if (!target) {
            store.add(copy);
            continue;
          }
          const current = existing.get(target.id);
          if (!current || current.updated !== target.updated || current.name !== copy.name) {
            stale = true;
            store.transaction.abort();
            return;
          }
          store.put({ ...copy, id: target.id });
        }
      };
      return request;
    });
  } catch (e) {
    if (stale)
      throw Error(
        "A recipe changed during review. Reload the library and reopen your backup. Nothing was imported.",
      );
    throw e;
  }
}
