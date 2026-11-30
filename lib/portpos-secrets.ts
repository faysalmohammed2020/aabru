import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { portposObject, publicPortposSettings } from "./portpos-settings";
import { PortposError } from "./portpos-core";

function encryptionKey() {
  const secret = process.env.PAYMENT_GATEWAY_ENCRYPTION_KEY?.trim() || process.env.NEXTAUTH_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) throw new PortposError("Configure a stable payment encryption secret of at least 32 characters", 503);
  return createHash("sha256").update(`aabru:portpos:credentials:v1:${secret}`).digest();
}
export function encryptPortposCredentials(appKey: string, secretKey: string) {
  const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from("PORTPOS:v1"));
  const data = Buffer.concat([cipher.update(JSON.stringify({ appKey, secretKey }), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}
export function decryptPortposCredentials(value: unknown) {
  try {
    if (typeof value !== "string") throw new Error();
    const [version, iv, tag, data, extra] = value.split(".");
    if (version !== "v1" || extra !== undefined || !iv || !tag || !data) throw new Error();
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from("PORTPOS:v1")); decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const result = JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8"));
    if (!result.appKey || !result.secretKey) throw new Error();
    return result as { appKey: string; secretKey: string };
  } catch { throw new PortposError("PortPos credentials are unavailable. Re-enter the merchant keys in Payment Settings.", 503); }
}
export function normalizePortposSettings(value: unknown, previousValue?: unknown) {
  const data = portposObject(value); const previous = portposObject(previousValue);
  const appKey = typeof data.appKey === "string" ? data.appKey.trim() : "";
  const secretKey = typeof data.secretKey === "string" ? data.secretKey.trim() : "";
  if (Boolean(appKey) !== Boolean(secretKey) || appKey.length > 512 || secretKey.length > 512 ||
      /[\r\n:]/.test(appKey) || /[\r\n]/.test(secretKey)) throw new PortposError("Enter both the PortPos App Key and Secret Key", 400);
  const credentialsEncrypted = appKey && secretKey ? encryptPortposCredentials(appKey, secretKey)
    : previous.type === "PORTPOS" && typeof previous.credentialsEncrypted === "string" ? previous.credentialsEncrypted : null;
  if (!credentialsEncrypted) throw new PortposError("PortPos App Key and Secret Key are required", 400);
  return { type: "PORTPOS", sandbox: data.sandbox !== false, isActive: data.isActive === true, credentialsEncrypted };
}
export function portposConfiguration(value: unknown) {
  const data = portposObject(value); const settings = publicPortposSettings(data);
  const credentials = decryptPortposCredentials(data.credentialsEncrypted);
  return { ...settings, ...credentials, accountFingerprint: createHash("sha256")
    .update(JSON.stringify([settings.sandbox, credentials.appKey, credentials.secretKey])).digest("hex") };
}
