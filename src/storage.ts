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

// Use add rather than put so a conflict aborts the entire import.
export async function importRecipes(recipes: Recipe[]) {
  const updated = Date.now();
  const copies = recipes.map((r) => ({ ...r, name: r.name.trim(), updated }));
  if (!copies.length || copies.some((r) => !r.name || !r.steps.length))
    throw Error("Each recipe needs a name and steps.");
  await transact("readwrite", (store) => {
    try {
      const [first, ...rest] = copies;
      const request = store.add(first);
      for (const copy of rest) store.add(copy);
      return request;
    } catch (error) {
      store.transaction.abort();
      throw error;
    }
  });
}
