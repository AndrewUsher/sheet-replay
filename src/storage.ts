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
