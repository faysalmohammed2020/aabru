"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { useWishlist } from "@/components/ecommarce/WishlistContext";

/** Wishlist add/remove for one product; sends guests to sign-in and returns them to `returnTo`. */
export function useWishlistToggle(productId: number | string, returnTo: string) {
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { status } = useSession();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const liked = isInWishlist(productId);

  const toggle = async () => {
    if (status !== "authenticated") { router.push(`/signin?callbackUrl=${encodeURIComponent(returnTo)}`); return; }
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch(liked ? `/api/wishlist?productId=${productId}` : "/api/wishlist", liked ? { method: "DELETE" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId }) });
      if (!response.ok) throw new Error();
      if (liked) removeFromWishlist(productId); else { addToWishlist(productId); toast.success("Saved to your wishlist"); }
    } catch { toast.error("Unable to update your wishlist. Please try again."); }
    finally { setSaving(false); }
  };

  return { liked, saving, busy: saving || status === "loading", toggle };
}
