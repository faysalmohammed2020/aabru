"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Home, PackageCheck, ShoppingBag, Truck, UserRound } from "lucide-react";

/** Tracking-number form; opens /track/<number>, which reads the live courier status. */
export function TrackOrderForm({ initialValue = "" }: { initialValue?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trackingNumber = value.trim();
    if (!/^[A-Za-z0-9_-]{3,80}$/.test(trackingNumber)) {
      setError("Please enter a valid tracking number (letters, numbers and dashes only).");
      return;
    }
    setError("");
    router.push(`/track/${encodeURIComponent(trackingNumber)}`);
  }
  return <form className="aabru-track-form" onSubmit={submit} noValidate>
    <label htmlFor="aabru-track-number">Tracking number</label>
    <div className="aabru-track-field">
      <input id="aabru-track-number" value={value} onChange={event => setValue(event.target.value)} placeholder="e.g. AB12345678" autoComplete="off" spellCheck={false} maxLength={80} aria-invalid={Boolean(error)} aria-describedby="aabru-track-hint" />
      <button type="submit" className="aabru-btn aabru-btn-primary">Track <ArrowRight size={16} aria-hidden="true" /></button>
    </div>
    {error ? <p className="aabru-track-error" role="alert">{error}</p> : <p id="aabru-track-hint" className="aabru-track-hint">You'll find it in the SMS or email we sent when your order was shipped.</p>}
  </form>;
}

export function TrackSignInHint() {
  return <div className="aabru-track-alt"><UserRound size={20} aria-hidden="true" /><span>Have an account? See every order's status in one place.</span><Link href="/ecommerce/user/orders" className="aabru-link">My orders <ArrowRight size={14} aria-hidden="true" /></Link></div>;
}

const JOURNEY = [
  { key: "confirmed", title: "Order confirmed", text: "We've received your order and are preparing it with care.", icon: ShoppingBag },
  { key: "picked_up", title: "Packed & handed over", text: "Your parcel has been picked up by our courier partner.", icon: PackageCheck },
  { key: "in_transit", title: "On the way", text: "Your parcel is travelling to your area.", icon: Truck },
  { key: "out_for_delivery", title: "Out for delivery", text: "Our rider is bringing it to your door today.", icon: Home },
  { key: "delivered", title: "Delivered", text: "Enjoy your Aabru pieces!", icon: Check },
] as const;

const STEP_FOR_STATUS: Record<string, number> = {
  pending: 0, assigned: 0, picked_up: 1, in_transit: 2, out_for_delivery: 3, delivered: 4,
};

/** Visual delivery timeline. Pass `status` from the shipment, or nothing for the illustrative version. */
export function TrackJourney({ status }: { status?: string }) {
  const current = status ? STEP_FOR_STATUS[status.toLowerCase()] ?? -1 : -1;
  return <ol className="aabru-track-journey">
    {JOURNEY.map((step, index) => {
      const state = current < 0 ? "upcoming" : index < current || (index === current && step.key === "delivered") ? "done" : index === current ? "current" : "upcoming";
      return <li key={step.key} data-state={state}>
        <span><step.icon size={18} aria-hidden="true" /></span>
        <div><strong>{step.title}</strong><p>{step.text}</p></div>
      </li>;
    })}
  </ol>;
}

