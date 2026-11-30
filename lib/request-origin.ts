export function isSameOriginRequest(request: Request) {
  try {
    const origin = new URL(request.headers.get("origin") || "");
    return ["http:", "https:"].includes(origin.protocol) &&
      origin.host === (request.headers.get("host") || new URL(request.url).host) &&
      request.headers.get("sec-fetch-site") !== "cross-site";
  } catch { return false; }
}
