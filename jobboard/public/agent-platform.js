// Google's Agent Platform (formerly Vertex AI) reads an API key from the x-goog-api-key header and
// refuses it as a Bearer token, which is the only way runtime/ sends a key. For that one host, move
// the key to the header Google reads. Every other request is passed on unchanged, and so is an
// OAuth access token, which Agent Platform does accept as a Bearer token.
const HOST = "https://aiplatform.googleapis.com";
const API_KEY = /^Bearer\s+((?:AIza|AQ\.)\S+)$/;

export function useAgentPlatformKeys(target = globalThis) {
  const send = target.fetch;
  if (typeof send !== "function") return;
  target.fetch = (input, init) => {
    if ((typeof input === "string" || input instanceof URL) && String(input).startsWith(`${HOST}/`)) {
      const headers = new Headers(init?.headers);
      const key = API_KEY.exec(headers.get("Authorization") || "")?.[1];
      if (key) {
        headers.delete("Authorization");
        headers.set("x-goog-api-key", key);
        return send.call(target, input, { ...init, headers });
      }
    }
    return send.call(target, input, init);
  };
}
