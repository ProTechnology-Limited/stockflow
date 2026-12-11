import Link from "next/link";
import { OfflineManager } from "@/components/offline-manager";
import { OfflineWorkspace } from "@/components/offline-workspace";

export default function OfflinePage() {
  return <main className="min-h-screen max-w-5xl mx-auto p-5 md:p-9">
    <div className="flex items-center justify-between gap-4 mb-5">
      <div><p className="text-sm muted">StockFlow offline workspace</p><h1 className="text-3xl font-bold">Capture operations</h1></div>
      <Link className="button !bg-slate-700" href="/dashboard">Back to workspace</Link>
    </div>
    <p className="muted mb-5">Operations are stored on this device and synchronized when a connection returns. Stale stock, payment or customer data may cause an operation to be held for review.</p>
    <OfflineManager/>
    <OfflineWorkspace/>
  </main>;
}
