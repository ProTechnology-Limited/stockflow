"use client";

export type OfflineOperationType = "sale" | "purchase" | "customer" | "payment" | "expense";
export type QueueStatus = "pending" | "blocked";

export interface QueuedOperation {
  id: string;
  businessId: string;
  type: OfflineOperationType;
  payload: Record<string, string>;
  createdAt: string;
  status: QueueStatus;
  error?: string;
}

export interface CachedCatalog {
  businessId?: string;
  products?: Array<{ id: string; name: string; quantity: number; reorderLevel: number; sellingPrice: string; costPrice: string }>;
  customers?: Array<{ id: string; name: string }>;
  suppliers?: Array<{ id: string; name: string }>;
  sales?: Array<{ id: string; reference: string; total: string; paid: string; due: string; currency: string }>;
  currency?: string;
}

const DATABASE = "stockflow-offline";
const VERSION = 1;
const QUEUE = "queue";
const CATALOG = "catalog";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(QUEUE)) database.createObjectStore(QUEUE, { keyPath: "id" });
      if (!database.objectStoreNames.contains(CATALOG)) database.createObjectStore(CATALOG);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open the offline database."));
  });
}

async function useStore<T>(name: string, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(name, mode);
    const request = work(transaction.objectStore(name));
    request.onerror = () => {
      database.close();
      reject(request.error || new Error("Unable to access offline data."));
    };
    transaction.oncomplete = () => {
      database.close();
      resolve(request.result);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Offline data transaction failed."));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Offline data transaction was aborted."));
    };
  });
}

export async function listQueuedOperations(): Promise<QueuedOperation[]> {
  const operations = await useStore<QueuedOperation[]>(QUEUE, "readonly", store => store.getAll());
  return operations.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export async function queueOperation(operation: QueuedOperation): Promise<void> {
  await useStore(QUEUE, "readwrite", store => store.put(operation));
}

export async function updateQueuedOperation(id: string, update: Partial<QueuedOperation>): Promise<void> {
  const operation = (await useStore<QueuedOperation | undefined>(QUEUE, "readonly", store => store.get(id)));
  if (!operation) return;
  await queueOperation({ ...operation, ...update });
}

export async function removeQueuedOperation(id: string): Promise<void> {
  await useStore(QUEUE, "readwrite", store => store.delete(id));
}

export async function readCachedCatalog(): Promise<CachedCatalog> {
  return (await useStore<CachedCatalog | undefined>(CATALOG, "readonly", store => store.get("workspace"))) || {};
}

export async function saveCachedCatalog(update: CachedCatalog): Promise<void> {
  const existing = await readCachedCatalog();
  const catalog = update.businessId && existing.businessId && update.businessId !== existing.businessId
    ? update
    : { ...existing, ...update };
  await useStore(CATALOG, "readwrite", store => store.put(catalog, "workspace"));
}

export function notifyQueueChanged(): void {
  window.dispatchEvent(new Event("stockflow:queue-updated"));
}
