import { hex } from "./ui.js";
import { readBody, sameOrigin } from "./http.js";
import { loginPage } from "./pages/login.js";

const enc = new TextEncoder();
function base32(text) {
  let bits = 0, value = 0;
  const out = [];
  for (const c of text) {
    value = ((value << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c)) & 0xffff;
    bits += 5;
    if (bits >= 8) { bits -= 8; out.push((value >> bits) & 255); }
  }
  return new Uint8Array(out);
}
async function hmac(key, data, hash) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
async function totp(secret, step) {
  const msg = new DataView(new ArrayBuffer(8));
  msg.setUint32(4, step);
  const h = await hmac(base32(secret), msg.buffer, "SHA-1");
  const n = new DataView(h.buffer).getUint32(h[19] & 15) & 0x7fffffff;
  return String(n % 1000000).padStart(6, "0");
}
const COOKIE = "__Host-session";
const WEEK = 604800;
// Only a keyed hash of each session token is stored. Changing TOTP_SECRET ends every session.
async function tokenHash(env, token) {
  return hex(await hmac(base32(env.TOTP_SECRET), enc.encode("session:" + token), "SHA-256"));
}
function sessionToken(request) {
  const m = (request.headers.get("cookie") || "").match(/(?:^|; )__Host-session=([0-9a-f]{64})(?:;|$)/);
  return m ? m[1] : null;
}
function sessionCookie(value, age) {
  return COOKIE + "=" + value + "; Path=/; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Strict";
}
export async function isOwner(request, env) {
  const token = sessionToken(request);
  if (!token) return false;
  const row = await env.DB.prepare("SELECT expires FROM sessions WHERE hash = ?1").bind(await tokenHash(env, token)).first();
  return !!row && row.expires > Date.now();
}
export async function login(request, env) {
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  const body = await readBody(request, 1024);
  if (body === null) return new Response("Request too large", { status: 413 });
  const code = (new URLSearchParams(body).get("code") || "").replace(/\s/g, "");
  if (!/^[0-9]{6}$/.test(code)) return loginPage("Wrong code.", 401);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  await env.DB.prepare("DELETE FROM fails WHERE at < ?1").bind(now - 3600000).run();
  // Counting and recording happen in one statement, so parallel requests cannot slip past.
  // Limits: 5 per address in 15 minutes, 40 overall in an hour. Blocked requests are not counted.
  const slot = await env.DB.prepare("INSERT INTO fails (ip, at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM fails WHERE ip = ?1 AND at > ?3) < 5 AND (SELECT COUNT(*) FROM fails) < 40").bind(ip, now, now - 900000).run();
  if (!slot.meta.changes) return loginPage("Too many attempts. Try again later.", 429);
  const current = Math.floor(now / 30000);
  let matched = 0;
  for (const step of [current - 1, current, current + 1]) {
    const expected = await totp(env.TOTP_SECRET, step);
    let diff = 0;
    for (let i = 0; i < 6; i++) diff |= expected.charCodeAt(i) ^ code.charCodeAt(i);
    if (!diff) matched = step;
  }
  if (!matched) return loginPage("Wrong code.", 401);
  const used = await env.DB.prepare("UPDATE meta SET last_step = ?1 WHERE id = 1 AND last_step < ?1").bind(matched).run();
  if (!used.meta.changes) return loginPage("That code was already used. Wait for the next one.", 401);
  await env.DB.prepare("DELETE FROM fails WHERE ip = ?1").bind(ip).run();
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare("DELETE FROM sessions WHERE expires < ?1").bind(now).run();
  await env.DB.prepare("INSERT INTO sessions (hash, expires) VALUES (?1, ?2)").bind(await tokenHash(env, token), now + WEEK * 1000).run();
  return new Response(null, { status: 303, headers: { location: "/", "set-cookie": sessionCookie(token, WEEK) } });
}
export async function logout(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  const token = sessionToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE hash = ?1").bind(await tokenHash(env, token)).run();
  return new Response(null, { status: 303, headers: { location: "/", "set-cookie": sessionCookie("", 0) } });
}
