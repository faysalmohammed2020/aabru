"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function PortposPaymentActions({ orderId }: { orderId: string }) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function act(action: "init" | "status") {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setMessage(null);
    try {
      const response = await fetch(`/api/portpos/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: Number(orderId) }) });
      const value = await response.json();
      if (!response.ok) { setMessage(value.error || "PortPos payment could not be confirmed"); return; }
      if (value.redirectUrl) { window.location.href = value.redirectUrl; return; }
      if (value.status === "success") { router.push("/ecommerce/payment-result"); router.refresh(); return; }
      setMessage(value.message || "Payment remains pending verification");
    } catch { setMessage("Payment could not be confirmed. Verify this order before paying again."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border border-border bg-card p-5" aria-label="PortPos order payment">
    <h2 className="font-semibold">PortPos payment</h2>
    <p className="text-sm text-muted-foreground">Complete payment for this order or verify a payment already made.</p>
    <div className="flex flex-wrap gap-2"><Button disabled={busy} aria-busy={busy} onClick={() => void act("init")}>Pay / resume PortPos</Button>
      <Button variant="outline" disabled={busy} onClick={() => void act("status")}>Verify payment</Button></div>
    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
  </section>;
}
