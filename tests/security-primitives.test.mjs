import test from "node:test";
import assert from "node:assert/strict";
import { validateUpload, createUploadAccessToken, verifyUploadAccessToken } from "../lib/upload-security.ts";

test("uploads reject executable content, SVG and spoofed image signatures", () => {
  for (const [name, type, content] of [["payload.svg", "image/svg+xml", "<svg onload=alert(1)>"], ["payload.html", "text/html", "<script>alert(1)</script>"], ["payload.png", "image/png", "not an image"]]) {
    const file = new File([content], name, { type });
    assert.equal(validateUpload({ file, bytes: new TextEncoder().encode(content), kind: "image" }).ok, false);
  }
});
test("protected upload tokens bind the path and expiry and reject tampering", () => {
  const previous = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "site-audit-only-test-secret";
  try {
    const token = createUploadAccessToken("payments/proof.png");
    assert.equal(verifyUploadAccessToken("payments/proof.png", token), true);
    assert.equal(verifyUploadAccessToken("other/proof.png", token), false);
    assert.equal(verifyUploadAccessToken("payments/proof.png", `${token}x`), false);
    assert.equal(verifyUploadAccessToken("payments/proof.png", createUploadAccessToken("payments/proof.png", -1)), false);
  } finally {
    if (previous === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = previous;
  }
});
