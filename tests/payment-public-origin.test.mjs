import test from "node:test";
import assert from "node:assert/strict";
import { resolvePaymentPublicOrigin } from "../lib/payment-public-origin.ts";

test("payment callbacks use an explicit HTTPS origin while authentication stays local", () => {
  const env = {
    PAYMENT_PUBLIC_URL: " https://shop.example.com/ ",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXTAUTH_URL: "http://localhost:3000",
  };
  assert.equal(resolvePaymentPublicOrigin(env), "https://shop.example.com");
  assert.equal(env.NEXTAUTH_URL, "http://localhost:3000");
});

test("existing public app URL configuration continues to work", () => {
  for (const key of ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_BASE_URL", "NEXT_PUBLIC_SITE_URL", "APP_URL", "NEXTAUTH_URL"]) {
    assert.equal(resolvePaymentPublicOrigin({ [key]: "https://shop.example.com/" }), "https://shop.example.com");
  }
});

test("callbacks reject missing, local, non-HTTPS and malformed explicit origins", () => {
  assert.throws(() => resolvePaymentPublicOrigin({}));
  for (const value of ["http://localhost:3000", "https://127.0.0.1", "https://192.168.1.2", "http://shop.example.com", "https://shop.example.com/path", "https://shop.example.com?token=x", "https://user:pass@shop.example.com", "invalid"]) {
    assert.throws(() => resolvePaymentPublicOrigin({ PAYMENT_PUBLIC_URL: value, NEXT_PUBLIC_APP_URL: "https://shop.example.com" }));
  }
});
