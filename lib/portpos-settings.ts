export function portposObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function portposGatewayId(value: unknown): number | null {
  const match = /^PORTPOS:(\d+)$/.exec(String(value ?? ""));
  const id = Number(match?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
export function publicPortposSettings(value: unknown) {
  const data = portposObject(value);
  return { type: "PORTPOS" as const, sandbox: data.sandbox !== false, isActive: data.isActive === true,
    hasCredentials: typeof data.credentialsEncrypted === "string" && data.credentialsEncrypted.length > 0 };
}
