import { seed } from "./seed.ts";
import type { Account, DemoState, Store } from "./types.ts";

const DB = "rebalance-demo";
const STORE = "data";
let pending: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  if (!pending)
    pending = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          pending = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        pending = undefined;
        reject(new Error("Не удалось открыть локальное хранилище"));
      };
      request.onblocked = () => {
        pending = undefined;
        reject(new Error("Закройте другие вкладки и повторите попытку"));
      };
    });
  return pending;
}

/** Все изменения записываются одной транзакцией IndexedDB; параллельные вкладки сериализуются. */
export async function transaction<T>(fn: (store: Store) => T): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const object = tx.objectStore(STORE);
    const request = object.get("state");
    let result: T;
    let failure: unknown;
    request.onsuccess = () => {
      try {
        const state: Store = request.result ?? seed();
        result = fn(state);
        object.put(state, "state");
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () =>
      reject(failure ?? new Error("Не удалось сохранить данные"));
    tx.onerror = () =>
      reject(failure ?? new Error("Ошибка локального хранилища"));
  });
}

export function current(store: Store): Account {
  const account = store.accounts.find((item) => item.id === store.session);
  if (!account) throw new Error("Войдите в демонстрационный аккаунт");
  return account;
}

export function view(account: Account): DemoState {
  return {
    user: {
      id: account.id,
      email: account.email,
      firstName: account.firstName,
      lastName: account.lastName,
      avatarUrl: account.avatarUrl,
    },
    budgets: account.budgets,
    transactions: account.transactions,
    goals: account.goals,
  };
}
