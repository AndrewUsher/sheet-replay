import type { Recipe } from "./engine";
const libraryChannel = "sheet-replay-library";

export function watchLibrary(refresh: () => void) {
  window.addEventListener("focus", refresh);
  const channel =
    typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(libraryChannel);
  channel?.addEventListener("message", refresh);
  return () => {
    window.removeEventListener("focus", refresh);
    channel?.close();
  };
}

function notifyLibrary() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(libraryChannel);
  channel.postMessage("library changed");
  channel.close();
}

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
        tx.oncomplete = () => {
          resolve(request.result);
          if (mode === "readwrite") notifyLibrary();
        };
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
function isCurrent(current: Recipe | undefined, expected: Recipe) {
  return current?.updated === expected.updated && current.name === expected.name;
}

export async function save(recipe: Recipe, expected?: Recipe) {
  const name = recipe.name.trim();
  if (!name || !recipe.steps.length) throw Error("Add a name and at least one step");
  const saved = { ...recipe, name, updated: Math.max(Date.now(), (expected?.updated ?? 0) + 1) };
  if (!expected) {
    await transact("readwrite", (store) => store.add(saved));
    return saved;
  }
  let stale = false;
  try {
    await transact("readwrite", (store) => {
      const request = store.get(expected.id);
      request.onsuccess = () => {
        if (!isCurrent(request.result, expected)) {
          stale = true;
          store.transaction.abort();
        } else {
          store.put({ ...saved, id: expected.id });
        }
      };
      return request;
    });
  } catch (error) {
    if (stale)
      throw Error(
        "This recipe changed or was deleted in another tab. You can save your edits as a copy.",
      );
    throw error;
  }
  return { ...saved, id: expected.id };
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
          if (!isCurrent(current, target) || target.name !== copy.name) {
            stale = true;
            store.transaction.abort();
            return;
          }
          store.put({ ...copy, id: target.id, updated: Math.max(updated, target.updated + 1) });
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
