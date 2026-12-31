import { hex } from "./ui.js";

export async function secure(res) {
  const headers = new Headers(res.headers);
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
  let body = res.body;
  if ((headers.get("content-type") || "").startsWith("text/html")) {
    body = (await res.text()).replaceAll("<script>", '<script nonce="' + nonce + '">');
  }
  headers.set("content-security-policy", "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'unsafe-inline'; img-src https://image.tmdb.org https://www.themoviedb.org; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  headers.set("x-frame-options", "DENY");
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "same-origin");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("strict-transport-security", "max-age=31536000");
  headers.set("cross-origin-opener-policy", "same-origin");
  headers.set("cache-control", "no-store");
  return new Response(body, { status: res.status, headers });
}
