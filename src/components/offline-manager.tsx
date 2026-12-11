"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  listQueuedOperations,
  notifyQueueChanged,
  removeQueuedOperation,
  updateQueuedOperation,
  type QueuedOperation
} from "@/lib/offline-queue";

export function OfflineManager() {
  const router = useRouter();
  const [operations, setOperations] = useState<QueuedOperation[]>([]);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const rerun = useRef(false);

  const refresh = useCallback(async () => {
    setOperations(await listQueuedOperations());
  }, []);

  const synchronize = useCallback(async () => {
    if (!navigator.onLine) return;
    if (running.current) {
      rerun.current = true;
      return;
    }
    running.current = true;
    setSyncing(true);
    setError("");
    let synchronized = false;
    try {
      const current = await listQueuedOperations();
      for (const operation of current) {
        if (operation.status === "blocked") continue;
        let response: Response;
        try {
          response = await fetch("/api/offline/sync", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(operation)
          });
        } catch {
          setError("Connection unavailable. Queued changes remain saved on this device.");
          break;
        }
        if (response.ok) {
          await removeQueuedOperation(operation.id);
          synchronized = true;
          continue;
        }
        const result = await response.json().catch(() => ({})) as { error?: string };
        if (response.status < 500) {
          await updateQueuedOperation(operation.id, {
            status: "blocked",
            error: result.error || `The server rejected this ${operation.type}.`
          });
          continue;
        }
        setError(result.error || "The server is temporarily unavailable; queued changes will retry.");
        break;
      }
    } catch (syncError) {
      setError(syncError instanceof Error ? syncError.message : "Unable to synchronize offline changes.");
    } finally {
      running.current = false;
      setSyncing(false);
      await refresh();
      if (synchronized) router.refresh();
      if (rerun.current) {
        rerun.current = false;
        window.setTimeout(() => window.dispatchEvent(new Event("stockflow:queue-updated")), 0);
      }
    }
  }, [refresh, router]);

  useEffect(() => {
    const updateStatus = () => setOnline(navigator.onLine);
    const onQueueChanged = () => {
      refresh().then(() => synchronize()).catch(syncError => setError(String(syncError)));
    };
    updateStatus();
    refresh().then(() => synchronize()).catch(syncError => setError(String(syncError)));
    window.addEventListener("online", updateStatus);
    window.addEventListener("online", synchronize);
    window.addEventListener("offline", updateStatus);
    window.addEventListener("stockflow:queue-updated", onQueueChanged);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(registrationError => {
        console.error("Offline app shell registration failed.", registrationError);
      });
    }
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("online", synchronize);
      window.removeEventListener("offline", updateStatus);
      window.removeEventListener("stockflow:queue-updated", onQueueChanged);
    };
  }, [refresh, synchronize]);

  async function retry(id: string) {
    await updateQueuedOperation(id, { status: "pending", error: undefined });
    await synchronize();
  }

  async function discard(id: string) {
    await removeQueuedOperation(id);
    notifyQueueChanged();
    await refresh();
  }

  return <aside aria-live="polite" className="card mb-5 border-slate-300 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>{online ? (syncing ? "Synchronizing offline changes..." : "Online") : "Offline mode"}</strong>
      <span className="muted">{operations.length} queued operation{operations.length === 1 ? "" : "s"}</span>
    </div>
    {error && <p className="text-red-700 mt-2">{error}</p>}
    {operations.map(operation => <div key={operation.id} className="mt-3 border-t pt-3">
      <p>{operation.type} · {new Date(operation.createdAt).toLocaleString()} · {operation.status}</p>
      {operation.error && <p className="text-red-700 mt-1">{operation.error}</p>}
      {operation.status === "blocked" && <div className="flex gap-2 mt-2"><button type="button" onClick={() => retry(operation.id)}>Retry</button><button type="button" className="!bg-slate-600" onClick={() => discard(operation.id)}>Discard</button></div>}
    </div>)}
  </aside>;
}
