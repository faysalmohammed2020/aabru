import type { Metadata } from "next";
import { AabruHelpBand, AabruPageHero } from "@/components/ecommarce/fashion/aabru/InfoPage";
import { TrackJourney, TrackOrderForm, TrackSignInHint } from "@/components/ecommarce/fashion/aabru/TrackOrder";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Enter your tracking number to see the latest delivery status of your Aabru order.",
};

export default function TrackPage() {
  return (
    <main className="aabru-page">
      <AabruPageHero crumb="Track your order" eyebrow="Customer care" title={<>Where's my <em>order?</em></>} intro="Follow your parcel from our studio to your doorstep. Status updates refresh automatically." />
      <div className="aabru-container">
        <div className="aabru-track">
          <section className="aabru-track-card" aria-labelledby="track-form-title">
            <h2 id="track-form-title">Track a parcel</h2>
            <p>Enter the tracking number from your shipping confirmation.</p>
            <TrackOrderForm />
            <TrackSignInHint />
          </section>
          <section className="aabru-track-card" aria-labelledby="track-journey-title">
            <h2 id="track-journey-title">Your order's journey</h2>
            <p>Here's what happens after you place an order.</p>
            <TrackJourney />
          </section>
        </div>
        <AabruHelpBand exclude="/track" title="Need help with a delivery?" />
      </div>
    </main>
  );
}
