"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { notifyQueueChanged, queueOperation, saveCachedCatalog, type CachedCatalog, type OfflineOperationType } from "@/lib/offline-queue";

export function QueuedForm({ type, businessId, children, className = "card space-y-3", submitLabel }: {
  type: OfflineOperationType;
  businessId: string;
  children: ReactNode;
  className?: string;
  submitLabel: string;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setMessage("");
    try {
      const payload: Record<string, string> = {};
      new FormData(form).forEach((value, key) => {
        if (typeof value === "string") payload[key] = value;
      });
      await queueOperation({
        id: crypto.randomUUID(),
        businessId,
        type,
        payload,
        createdAt: new Date().toISOString(),
        status: "pending"
      });
      form.reset();
      setMessage(navigator.onLine ? "Saved. Synchronizing..." : "Saved on this device. It will sync when you're online.");
      notifyQueueChanged();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this operation offline.");
    } finally {
      setSaving(false);
    }
  }

  return <form onSubmit={submit} className={className}>
    {children}
    <button className="w-full" disabled={saving}>{saving ? "Saving..." : submitLabel}</button>
    {message && <p aria-live="polite" className="muted text-sm">{message}</p>}
  </form>;
}

export function CacheOfflineCatalog({ catalog }: { catalog: CachedCatalog }) {
  useEffect(() => {
    saveCachedCatalog(catalog).catch(error => console.error("Could not cache offline workspace data.", error));
  }, [catalog]);
  return null;
}
