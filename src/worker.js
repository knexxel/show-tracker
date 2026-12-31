const CSS = [
  ":root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--line:#e7e5e4}",
  "@media (prefers-color-scheme:dark){:root{--bg:#111110;--fg:#ededec;--muted:#8f8c87;--line:#2a2927}}",
  "*{box-sizing:border-box}",
  "body{margin:0 auto;max-width:34rem;padding:2rem 1rem;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}",
  "h1{font-size:1.25rem;margin:0 0 1rem}",
  "input,button,select{font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:8px;padding:.4rem .7rem}",
  "select option{background:var(--bg)}",
  "button{cursor:pointer;min-width:2.5rem}",
  "form{display:flex;gap:.5rem}",
  "form input{flex:1;min-width:0}",
  "nav{display:flex;gap:.5rem;margin:1rem 0;flex-wrap:wrap}",
  "nav a{color:var(--muted);padding:.2rem .25rem;font-size:.875rem;white-space:nowrap}",
  "nav a[aria-current]{color:var(--fg);text-decoration:underline}",
  "ul{list-style:none;margin:0;padding:0}",
  "li{border-top:1px solid var(--line);padding:.8rem 0}",
  ".row{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}",
  ".title{flex:1;font-weight:600;overflow-wrap:anywhere}",
  ".pos{color:var(--muted);font-variant-numeric:tabular-nums}",
  ".row+.row{margin-top:.5rem}",
  ".spacer{flex:1}",
  "p,footer{color:var(--muted);font-size:.85rem}",
  "#results button{display:flex;gap:.6rem;align-items:center;width:100%;text-align:left;margin-top:.4rem}",
  "img{width:80px;height:120px;object-fit:cover;border-radius:4px;flex:none}",
  "li{display:grid;grid-template-columns:auto 1fr;column-gap:.8rem}",
  "li>img,li>.cover{grid-row:span 2}",
  ".cover img{display:block}",
  "#results img{width:46px;height:69px}",
  "a{color:inherit;text-decoration:none}",
  "li>.row{grid-column:2}",
  "nav{gap:.25rem;justify-content:space-between;flex-wrap:nowrap;overflow-x:auto}nav a{font-size:.8125rem;padding:.2rem 0}",
  ".spacer{flex-basis:100%}",
  ".top{display:flex;justify-content:space-between;align-items:baseline}",
  "li{scroll-margin-top:.5rem}",
  ".logout{display:inline}.logout button{border:0;padding:0;min-width:0;border-radius:0}"
].join("\n");
const STATUSES = ["Watching", "On Hold", "Finished", "Plan to Watch"];
const slug = status => status.toLowerCase().replaceAll(" ", "-");

export default {
  async scheduled(event, env) {
    await checkNewEpisodes(env, event.scheduledTime);
  },
  async fetch(request, env) {
    let res;
    try {
      res = await route(request, env);
    } catch (error) {
      console.error(error);
      res = new Response("Something went wrong. Try again.", { status: 500 });
    }
    return secure(res);
  },
};

async function route(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/login") {
    if (request.method === "POST") return login(request, env);
    return request.method === "GET" || request.method === "HEAD" ? loginPage("", 200) : new Response("Method not allowed", { status: 405 });
  }
  if (url.pathname === "/logout") return logout(request, env);
  if (url.pathname === "/edit") return edit(request, env);
  if (url.pathname === "/log") return logEntry(request, env);
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  if (url.pathname === "/") return home(request, url, env);
  if (url.pathname === "/diary") return redirect("/?tab=diary");
  if (url.pathname === "/suggest") return suggest(request, url, env);
  const found = await searchPage(request, env) || await detail(request, url, env);
  return found || new Response("Not found", { status: 404 });
}

async function secure(res) {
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

// Returns null on timeout, network error, bad status or unreadable JSON.
async function tmdb(env, path, params) {
  const target = new URL("https://api.themoviedb.org/3/" + path);
  target.search = new URLSearchParams({ ...params, api_key: env.TMDB_KEY }).toString();
  try {
    const r = await fetch(target, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { status: r.status };
    const data = await r.json();
    return data && typeof data === "object" ? { status: 200, data } : { status: 502 };
  } catch {
    return { status: 504 };
  }
}
const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === "object") : []);
const shows = data => list(data.results).filter(x => Number.isInteger(x.id) && x.name);

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
}
const html = body => new Response(body, { headers: { "content-type": "text/html;charset=utf-8" } });
const redirect = location => new Response(null, { status: 303, headers: { location } });
const image = path => (path ? '<img alt="" src="https://image.tmdb.org/t/p/w185' + esc(path) + '">' : '<img alt="">');
const seasonList = d => list(d.seasons).filter(x => x.season_number > 0 && x.episode_count).map(x => ({ n: x.season_number, count: x.episode_count }));

async function seasonsOf(env, id) {
  const r = await tmdb(env, "tv/" + id, {});
  return r.data ? seasonList(r.data) : [];
}

// Forms. Every change is a normal POST to /edit, so the page works from server HTML.
function form(back, fields, inner, cls, id) {
  return '<form method="post" action="/edit" autocomplete="off"' + (cls ? ' class="' + cls + '"' : "") + (id ? ' id="' + id + '"' : "") + '>'
    + Object.entries({ back, ...fields }).map(([k, v]) => '<input type="hidden" name="' + k + '" value="' + esc(v) + '">').join("")
    + inner + "</form>";
}
function addForm(tmdbId, status, back, label) {
  return form(back, { tmdb: tmdbId, status }, '<button name="do" value="add">' + label + "</button>", "act");
}
function select(name, label, options, current) {
  return '<select name="' + name + '" aria-label="' + esc(label) + '">'
    + options.map(([text, value]) => '<option value="' + esc(value) + '"' + (value === current ? " selected" : "") + ">" + esc(text) + "</option>").join("")
    + "</select>";
}
function numbers(prefix, values, current) {
  return [...new Set(values.concat(current))].sort((a, b) => a - b).map(n => [prefix + n, n]);
}
const upTo = last => Array.from({ length: last }, (_, i) => i + 1);

function controls(x, seasons, back, onDetail) {
  const now = seasons.find(y => y.n === x.s);
  const seasonNumbers = seasons.length ? seasons.map(y => y.n) : upTo(Math.max(x.s + 3, 10));
  const inner = select("s", "Season of " + x.name, numbers("S", seasonNumbers, x.s), x.s)
    + select("e", "Episode of " + x.name, numbers("E", upTo(now ? now.count : Math.max(x.e + 10, 30)), x.e), x.e)
    + '<button name="do" value="next">+ Ep</button>'
    + (onDetail ? "" : '<span class="spacer"></span>')
    + select("status", "Status of " + x.name, STATUSES.map(v => [v, v]), x.status)
    + '<button name="do" value="remove" data-confirm="' + esc("Remove " + x.name + "?") + '" aria-label="' + esc("Remove " + x.name) + '">' + (onDetail ? "Remove" : "✕") + "</button>";
  return form(back, { id: x.id, changed: "" }, inner, onDetail ? "act" : "row");
}

// Submit on dropdown change, save without adding history entries, and make Back return to the previous page.
// The forms and links still work without JavaScript.
function editScript() {
  document.addEventListener("change", event => {
    const select = event.target.closest('form[action="/edit"] select');
    if (!select) return;
    select.form.elements.changed.value = select.name;
    select.form.requestSubmit();
  });
  let saving = false;
  document.addEventListener("submit", async event => {
    const form = event.target;
    if (form.getAttribute("action") !== "/edit") return;
    event.preventDefault();
    const button = event.submitter;
    if (saving || (button && button.dataset.confirm && !confirm(button.dataset.confirm))) return;
    saving = true;
    const data = new URLSearchParams(new FormData(form));
    if (button && button.name) data.append(button.name, button.value);
    try {
      const r = await fetch("/edit", { method: "POST", body: data, redirect: "manual" });
      if (r.type !== "opaqueredirect") throw new Error(await r.text());
    } catch (error) {
      alert("Could not save. " + error.message);
      location.reload();
      return;
    }
    const target = "/" + data.get("back");
    if (location.pathname + location.search === target) location.reload();
    else location.replace(target);
  });
  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-back]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const from = document.referrer;
    if (history.length > 1 && from.startsWith(location.origin + "/") && !from.startsWith(location.origin + "/login")) {
      event.preventDefault();
      history.back();
    }
  });
}
// Suggestions while typing. The server renders them.
function suggestScript() {
  const input = document.getElementById("name");
  const results = document.getElementById("results");
  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    results.replaceChildren();
    const q = input.value.trim();
    if (q.length < 2) return;
    timer = setTimeout(async () => {
      try {
        const r = await fetch("/suggest?q=" + encodeURIComponent(q));
        if (!r.ok) throw new Error(r.status);
        const text = await r.text();
        if (q === input.value.trim()) results.innerHTML = text;
      } catch {
        results.textContent = "Search unavailable. Press Search to try again.";
      }
    }, 300);
  });
}
const EDIT_SCRIPT = "<script>(" + editScript.toString() + ")()</script>";

async function home(request, url, env) {
  const owner = await isOwner(request, env);
  const saved = (await readList(env)).shows || [];
  const tab = STATUSES.find(s => slug(s) === url.searchParams.get("tab")) || "Watching";
  const diaryTab = owner && url.searchParams.get("tab") === "diary";
  const back = diaryTab ? "?tab=diary" : tab === "Watching" ? "" : "?tab=" + slug(tab);
  const visible = diaryTab ? [] : saved.filter(x => x.status === tab);
  // Real season and episode counts for the first 30 shows, to stay within the Worker's request limit.
  const seasons = await Promise.all(visible.map((x, i) => (owner && x.tmdb && i < 30 ? seasonsOf(env, x.tmdb) : [])));
  const items = visible.map((x, i) => {
    const link = x.tmdb ? "/show/" + x.tmdb : "";
    const cover = link ? '<a class="cover" href="' + link + '" aria-label="' + esc("Details for " + x.name) + '">' + image(x.poster) + "</a>" : image(x.poster);
    const title = link ? '<a href="' + link + '">' + esc(x.name) + "</a>" : esc(x.name);
    return '<li id="s' + x.id + '">' + cover + '<div class="row"><span class="title">' + title + (x.fresh ? ' <small class="pos">New episodes</small>' : "") + "</span></div>"
      + (owner ? controls(x, seasons[i], back, false) : '<div class="row"><span class="pos">S' + x.s + " E" + x.e + "</span></div>")
      + "</li>";
  }).join("");
  const tabs = STATUSES.map(s => '<a href="/' + (s === "Watching" ? "" : "?tab=" + slug(s)) + '"' + (s === tab && !diaryTab ? ' aria-current="page"' : "") + ">" + s + "</a>").join("")
    + (owner ? '<a href="/?tab=diary"' + (diaryTab ? ' aria-current="page"' : "") + ">Diary</a>" : "");
  const account = owner ? '<form method="post" action="/logout" class="logout"><button>Log out</button></form>' : '<a href="/login">Log in</a>';
  const search = owner ? '<form id="add" method="get" action="/search"><input id="name" name="q" placeholder="Search shows" aria-label="Show name" required maxlength="100" autocomplete="off"><button>Search</button></form><div id="results"></div>' : "";
  return html('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shows</title><style>' + CSS + DIARY_CSS + "</style></head><body>"
    + '<div class="top"><h1>Shows</h1>' + account + "</div>" + search
    + "<nav>" + tabs + "</nav>"
    + (diaryTab ? await diaryList(env, url) : "<ul>" + items + "</ul>" + (items ? "" : "<p>Nothing here yet.</p>"))
    + (owner ? EDIT_SCRIPT + "<script>(" + suggestScript.toString() + ")()</script>" : "")
    + "</body></html>");
}

async function suggest(request, url, env) {
  if (!(await isOwner(request, env))) return new Response("Log in first", { status: 401 });
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return new Response("Bad request", { status: 400 });
  const r = await tmdb(env, "search/tv", { query: q });
  if (!r.data) return new Response("TMDB is unavailable", { status: 502 });
  return html(shows(r.data).slice(0, 5).map(x => {
    const year = String(x.first_air_date || "").slice(0, 4);
    return form("", { tmdb: x.id, status: "Watching" }, '<button name="do" value="add">' + image(x.poster_path) + "<span>" + esc(x.name + (year ? " (" + year + ")" : "")) + "</span></button>");
  }).join(""));
}

async function edit(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (!sameOrigin(request) || !(await isOwner(request, env))) return new Response("Read only", { status: 403 });
  const body = await readBody(request, 4096);
  if (body === null) return new Response("Request too large", { status: 413 });
  const f = new URLSearchParams(body);
  const action = f.get("do") || f.get("changed");
  if (!["add", "remove", "next", "status", "s", "e"].includes(action)) return new Response("Bad request", { status: 400 });
  const value = f.get(action);
  if ((action === "add" || action === "status") && !STATUSES.includes(f.get("status"))) return new Response("Bad request", { status: 400 });
  if ((action === "s" || action === "e") && !/^[0-9]{1,4}$/.test(value || "")) return new Response("Bad request", { status: 400 });
  const wanted = f.get("back") || "";
  const back = /^(\?tab=[a-z-]{1,20}|show\/[0-9]{1,9}|search\?q=[A-Za-z0-9%._~+*!'()-]{1,900})?$/.test(wanted) ? wanted : "";
  const id = Number(f.get("id"));

  // Show details come from TMDB, never from the form.
  let added, info, change = null;
  if (action === "add") {
    const tmdbId = f.get("tmdb") || "";
    if (!/^[0-9]{1,9}$/.test(tmdbId)) return new Response("Bad request", { status: 400 });
    const r = await tmdb(env, "tv/" + tmdbId, {});
    if (!r.data || !r.data.name) return new Response("Could not reach TMDB. Go back and try again.", { status: 502 });
    const addedInfo = infoFrom(r.data);
    if (f.get("status") === "Finished" && !addedInfo.ended) return new Response("This show is still airing, so it can't be finished.", { status: 400 });
    added = clean({ aired: airKey(addedInfo), id: Date.now(), tmdb: r.data.id, name: r.data.name, poster: r.data.poster_path, s: 1, e: 0, status: f.get("status") });
  }

  // Retry if the list changed between reading and writing.
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readList(env);
    const all = current.shows || [];
    const x = all.find(y => y.id === id);
    if (action === "add") {
      if (all.some(y => y.tmdb === added.tmdb)) return redirect("/" + back);
      if (all.length >= 500) return new Response("The list is full", { status: 400 });
      all.unshift(added);
    } else if (!x) {
      return redirect("/" + back);
    } else if (action === "remove") {
      all.splice(all.indexOf(x), 1);
    } else {
      if (info === undefined) info = x.tmdb ? await showInfo(env, x.tmdb) : null;
      if (!info && x.tmdb && action === "status" && value === "Finished") return new Response("Could not reach TMDB. Try again.", { status: 502 });
      if (info && !info.ended && action === "status" && value === "Finished") return new Response("This show is still airing, so it can't be finished.", { status: 400 });
      if (info && !x.aired) x.aired = airKey(info);
      const old = JSON.stringify(clean(x));
      change = progress(x, action, value, info);
      if (JSON.stringify(clean(x)) !== old) toTop(all, x);
    }
    const done = await env.DB.prepare("UPDATE list SET data = ?1, version = version + 1 WHERE id = 1 AND version = ?2")
      .bind(JSON.stringify(all.map(clean)), current.version).run();
    if (done.meta.changes) {
      if (change) await record(request, env, x, change);
      return redirect("/" + back);
    }
  }
  return new Response("The list is busy. Go back and try again.", { status: 409 });
}

async function detail(request, url, env) {
  const m = url.pathname.match(/^\/show\/([0-9]{1,9})$/);
  if (!m) return null;
  const r = await tmdb(env, "tv/" + m[1], { append_to_response: "credits" });
  if (!r.data || !r.data.name) return new Response("Could not load this show", { status: r.status === 404 ? 404 : 502 });
  const d = r.data;
  let mine, owner = false;
  try {
    owner = await isOwner(request, env);
    mine = ((await readList(env)).shows || []).find(x => x.tmdb === Number(m[1]));
  } catch (error) {
    console.error(error);
  }
  const back = "show/" + Number(m[1]);
  let progress = "";
  if (owner) progress = mine ? controls(mine, seasonList(d), back, true) : addForm(Number(m[1]), "Plan to Watch", back, "+ Add to list");
  else if (mine) progress = "<p>" + esc(mine.status + " · S" + mine.s + " E" + mine.e) + "</p>";
  const img = (size, path) => "https://image.tmdb.org/t/p/" + size + path;
  const facts = [(d.first_air_date || "").slice(0, 4), d.status, Number(d.vote_average) ? "★ " + Number(d.vote_average).toFixed(1) : ""].filter(Boolean).join(" · ");
  const seasons = list(d.seasons).map(s => "<li><span>" + esc(s.name) + "</span><span>" + esc(s.episode_count) + " episodes</span></li>").join("");
  const cast = list(d.credits && d.credits.cast).slice(0, 8).map(c => "<li><span>" + esc(c.name) + "</span><span>" + esc(c.character) + "</span></li>").join("");
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(d.name) + '</title><style>'
    + ':root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--line:#e7e5e4}@media (prefers-color-scheme:dark){:root{--bg:#111110;--fg:#ededec;--muted:#8f8c87;--line:#2a2927}}'
    + 'body{margin:0 auto;max-width:34rem;padding:1.5rem 1rem;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}a{color:var(--muted)}h1{font-size:1.25rem;margin:0}h2{font-size:1rem;margin:1.5rem 0 .5rem}'
    + '.head{display:flex;gap:1rem;margin-top:1rem}.head img{width:120px;height:180px;object-fit:cover;border-radius:8px;flex:none}.muted{color:var(--muted);font-size:.9rem}.back{width:100%;border-radius:8px;margin-top:1rem;display:block}'
    + 'ul{list-style:none;margin:0;padding:0}li{display:flex;justify-content:space-between;gap:1rem;border-top:1px solid var(--line);padding:.5rem 0}li span+span{color:var(--muted);text-align:right}' + CONTROLS + DIARY_CSS + '</style></head><body>'
    + '<a href="/" data-back>← Back</a>'
    + (d.backdrop_path ? '<img class="back" alt="" src="' + esc(img("w780", d.backdrop_path)) + '">' : "")
    + '<div class="head">' + (d.poster_path ? '<img alt="" src="' + esc(img("w342", d.poster_path)) + '">' : "")
    + '<div><h1>' + esc(d.name) + '</h1><div class="muted">' + esc(facts) + '</div><div class="muted">' + esc(list(d.genres).map(g => g.name).join(", ")) + '</div><div id="edit">' + progress + '</div></div></div>'
    + '<p>' + esc(d.overview) + '</p>'
    + (owner ? await diarySection(request, env, Number(m[1]), mine) : "")
    + (seasons ? "<h2>Seasons</h2><ul>" + seasons + "</ul>" : "")
    + (cast ? "<h2>Cast</h2><ul>" + cast + "</ul>" : "")
    + ''
    + EDIT_SCRIPT + '</body></html>';
  return new Response(html, { headers: { "content-type": "text/html;charset=utf-8" } });
}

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
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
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
async function isOwner(request, env) {
  const token = sessionToken(request);
  if (!token) return false;
  const row = await env.DB.prepare("SELECT expires FROM sessions WHERE hash = ?1").bind(await tokenHash(env, token)).first();
  return !!row && row.expires > Date.now();
}
const sameOrigin = request => request.headers.get("origin") === new URL(request.url).origin;
// Reads at most max bytes. Returns null if the body is larger.
async function readBody(request, max) {
  if (Number(request.headers.get("content-length")) > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}
async function readList(env) {
  const row = await env.DB.prepare("SELECT data, version FROM list WHERE id = 1").first();
  if (!row) throw new Error("list row missing");
  // Damaged data is an error, never an empty list that could be saved over it.
  const saved = row.data === null ? null : JSON.parse(row.data);
  if (saved !== null && !Array.isArray(saved)) throw new Error("list data damaged");
  return { shows: saved && saved.filter(valid).map(clean), version: row.version };
}
function valid(x) {
  return !!x && typeof x === "object" && typeof x.name === "string" && x.name.trim() !== "";
}
function clean(x) {
  const int = (v, min, max) => Math.min(max, Math.max(min, Math.floor(Number(v)) || min));
  return {
    id: Number(x.id) || 0,
    fresh: x.fresh ? true : undefined,
    aired: /^[0-9]{1,3}\.[0-9]{1,4}$/.test(x.aired) ? x.aired : undefined,
    tmdb: Number.isInteger(x.tmdb) && x.tmdb > 0 ? x.tmdb : undefined,
    poster: typeof x.poster === "string" && /^\/[A-Za-z0-9._-]{1,100}$/.test(x.poster) ? x.poster : null,
    name: String(x.name).slice(0, 100),
    s: int(x.s, 1, 999),
    e: int(x.e, 0, 9999),
    status: STATUSES.includes(x.status) ? x.status : "Watching",
  };
}
function loginPage(message, status) {
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Log in</title><style>'
    + ':root{color-scheme:light dark}body{margin:0 auto;max-width:20rem;padding:3rem 1rem;font:16px/1.5 system-ui,sans-serif}h1{font-size:1.25rem}input,button{font:inherit;width:100%;box-sizing:border-box;padding:.6rem;border-radius:8px;border:1px solid #8886;margin-bottom:.5rem}</style></head><body>'
    + '<h1>Log in</h1><form method="post" action="/login"><input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Access code" aria-label="Access code" required autofocus><button>Log in</button></form>'
    + '<p>' + message + '</p><a href="/">Back to the list</a></body></html>', { status, headers: { "content-type": "text/html;charset=utf-8" } });
}
async function login(request, env) {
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
async function logout(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  const token = sessionToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE hash = ?1").bind(await tokenHash(env, token)).run();
  return new Response(null, { status: 303, headers: { location: "/", "set-cookie": sessionCookie("", 0) } });
}
const CONTROLS = "#edit,.act{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.5rem}#edit p{margin:0}button,select{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:.35rem .7rem;cursor:pointer}";

async function searchPage(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/search") return null;
  if (!(await isOwner(request, env))) return redirect("/login");
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return redirect("/");
  const r = await tmdb(env, "search/tv", { query: q });
  if (!r.data) return new Response("Search failed. Go back and try again.", { status: 502 });
  const found = shows(r.data);
  const have = new Set(((await readList(env)).shows || []).map(x => x.tmdb));
  const back = "search?q=" + encodeURIComponent(q);
  const items = found.map(x => '<li><a href="/show/' + Number(x.id) + '">' + (x.poster_path ? '<img alt="" src="https://image.tmdb.org/t/p/w185' + esc(x.poster_path) + '">' : '<span class="blank"></span>') + '</a><div><a href="/show/' + Number(x.id) + '"><b>' + esc(x.name) + '</b></a><div class="muted">' + esc(String(x.first_air_date || "").slice(0, 4)) + "</div>"
    + (have.has(x.id) ? '<div class="act"><button disabled>In your list</button></div>' : addForm(x.id, "Watching", back, "+ Add")) + "</div></li>").join("");
  const page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Search</title><style>'
    + ':root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--line:#e7e5e4}@media (prefers-color-scheme:dark){:root{--bg:#111110;--fg:#ededec;--muted:#8f8c87;--line:#2a2927}}'
    + 'body{margin:0 auto;max-width:34rem;padding:1.5rem 1rem;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}a{color:inherit;text-decoration:none}h1{font-size:1.25rem}.muted{color:var(--muted);font-size:.9rem}'
    + 'ul{list-style:none;margin:0;padding:0}li{display:flex;gap:.8rem;border-top:1px solid var(--line);padding:.8rem 0}img,.blank{display:block;width:80px;height:120px;object-fit:cover;border-radius:4px;background:var(--line)}' + CONTROLS + '</style></head><body>'
    + '<a href="/" data-back>← Back</a><h1>Results for ' + esc(q) + '</h1>' + (items ? "<ul>" + items + "</ul>" : "<p>No shows found.</p>")
    + EDIT_SCRIPT + '</body></html>';
  return html(page);
}


// Diary: a private log of what was watched and when.
const DIARY_CSS = ".entry{border-top:1px solid var(--line);padding:.6rem 0;display:flex;gap:.8rem}.entry>div{flex:1;min-width:0}.entry img{width:46px;height:69px;object-fit:cover;border-radius:4px;flex:none}.entry p{margin:.2rem 0;white-space:pre-wrap;overflow-wrap:anywhere}.entry small{color:var(--muted)}.entry button,.log button{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:.3rem .7rem;cursor:pointer}.log{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}.log input,.log textarea{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:.35rem .5rem}.log input[type=number]{width:5.5rem}.log textarea{width:100%;box-sizing:border-box}";
const DIARY_SCRIPT = "<script>document.addEventListener('submit',e=>{const b=e.submitter;if(b&&b.value==='delete'&&!confirm('Delete this diary entry?'))e.preventDefault()})</script>";

function today(request) {
  const format = zone => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  try { return format((request.cf && request.cf.timezone) || "Asia/Kolkata"); } catch { return format("Asia/Kolkata"); }
}
function validDate(v) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "1900-01-01" && v <= "2100-12-31";
}
function entryHtml(x, back, full) {
  const pos = [x.s === null ? "" : "S" + x.s, x.e === null ? "" : "E" + (x.first_e && x.first_e < x.e ? x.first_e + "–" : "") + x.e].filter(Boolean).join(" ");
  const info = [x.watched, pos, x.rewatch ? "↻ Rewatch" : ""].filter(Boolean).join(" · ");
  return '<div class="entry">' + (full ? '<a href="/show/' + Number(x.tmdb) + '">' + image(x.poster) + "</a>" : "")
    + "<div>" + (full ? '<a href="/show/' + Number(x.tmdb) + '"><b>' + esc(x.name) + "</b></a><br>" : "")
    + "<small>" + esc(info) + "</small>" + (x.note ? "<p>" + esc(x.note) + "</p>" : "")
    + '<form method="post" action="/log"><input type="hidden" name="back" value="' + back + '"><input type="hidden" name="id" value="' + Number(x.id) + '"><button name="do" value="delete">Delete</button></form></div></div>';
}

async function diarySection(request, env, tmdbId, mine) {
  const rows = (await env.DB.prepare("SELECT * FROM diary WHERE tmdb = ?1 ORDER BY watched DESC, id DESC LIMIT 100").bind(tmdbId).all()).results;
  return "<h2>Diary</h2>"
    + '<form method="post" action="/log" class="log" autocomplete="off"><input type="hidden" name="tmdb" value="' + tmdbId + '">'
    + '<input type="date" name="watched" aria-label="Date watched" value="' + today(request) + '" required>'
    + '<input type="number" name="s" placeholder="Season" aria-label="Season" min="0" max="999" value="' + (mine ? mine.s : "") + '">'
    + '<input type="number" name="e" placeholder="Episode" aria-label="Episode" min="0" max="9999" value="' + (mine ? mine.e : "") + '">'
    + '<textarea name="note" rows="3" maxlength="1000" placeholder="Note (optional)" aria-label="Note"></textarea>'
    + '<label><input type="checkbox" name="rewatch" value="1"> Rewatch</label>'
    + '<button name="do" value="add">Log</button></form>'
    + rows.map(x => entryHtml(x, "show", false)).join("") + DIARY_SCRIPT;
}

async function logEntry(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (!sameOrigin(request) || !(await isOwner(request, env))) return new Response("Read only", { status: 403 });
  const body = await readBody(request, 16384);
  if (body === null) return new Response("Request too large", { status: 413 });
  const f = new URLSearchParams(body);
  const bad = () => new Response("Bad request", { status: 400 });

  if (f.get("do") === "delete") {
    const id = f.get("id") || "";
    if (!/^[0-9]{1,12}$/.test(id)) return bad();
    const row = await env.DB.prepare("DELETE FROM diary WHERE id = ?1 RETURNING tmdb").bind(Number(id)).first();
    return redirect(row && f.get("back") === "show" ? "/show/" + Number(row.tmdb) : "/?tab=diary");
  }
  if (f.get("do") !== "add") return bad();
  const tmdbId = f.get("tmdb") || "";
  const watched = f.get("watched") || "";
  const s = f.get("s") || "", e = f.get("e") || "";
  if (!/^[0-9]{1,9}$/.test(tmdbId) || !validDate(watched) || !/^[0-9]{0,3}$/.test(s) || !/^[0-9]{0,4}$/.test(e)) return bad();
  const note = (f.get("note") || "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
  // Name and poster come from TMDB, never from the form.
  const r = await tmdb(env, "tv/" + tmdbId, {});
  if (!r.data || !r.data.name) return new Response("Could not reach TMDB. Go back and try again.", { status: 502 });
  const poster = /^\/[A-Za-z0-9._-]{1,100}$/.test(r.data.poster_path || "") ? r.data.poster_path : null;
  if (s !== "" && e !== "") await env.DB.prepare("DELETE FROM diary WHERE tmdb = ?1 AND watched = ?2 AND s = ?3 AND e = ?4 AND first_e = ?4 AND auto = 1").bind(Number(tmdbId), watched, Number(s), Number(e)).run();
  await env.DB.prepare("INSERT INTO diary (tmdb, name, poster, watched, s, e, note, rewatch) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
    .bind(Number(tmdbId), String(r.data.name).slice(0, 100), poster, watched, s === "" ? null : Number(s), e === "" ? null : Number(e), note, f.get("rewatch") ? 1 : 0).run();
  const info = infoFrom(r.data);
  await saveList(env, all => {
    const x = all.find(y => y.tmdb === Number(tmdbId));
    if (!x) return false;
    const ns = Number(s), ne = Number(e);
    if (!f.get("rewatch") && s !== "" && e !== "" && (ns > x.s || (ns === x.s && ne > x.e))) {
      x.s = ns; x.e = ne; x.fresh = false;
      x.status = info.ended && caughtUp(x, info) ? "Finished" : "Watching";
    }
    toTop(all, x);
  });
  return redirect("/?tab=diary");
}


// Status rules. s and e are the last season and episode watched.
async function showInfo(env, id) {
  const r = await tmdb(env, "tv/" + id, {});
  return r.data ? infoFrom(r.data) : null;
}
function infoFrom(data) {
  const last = data.last_episode_to_air;
  return { seasons: seasonList(data), ended: ["Ended", "Canceled"].includes(data.status), last: last && last.season_number > 0 ? { s: last.season_number, e: last.episode_number } : null };
}
function caughtUp(x, info) {
  const last = info && info.last;
  if (!last) return false;
  if (x.s !== last.s) return x.s > last.s;
  const season = info.seasons.find(y => y.n === x.s);
  return x.e >= (season ? Math.min(last.e, season.count) : last.e);
}
// Applies one change to a show. Returns the episodes newly watched or un-watched.
function progress(x, action, value, info) {
  const before = { s: x.s, e: x.e };
  if (action === "status") {
    x.status = value;
    if (value === "Finished" && info && info.last) { x.s = info.last.s; x.e = info.last.e; }
    x.fresh = false;
    return null;
  }
  if (action === "s") {
    x.s = Number(value);
    x.e = 0;
    if (x.status === "Finished") x.status = "Watching";
    x.fresh = false;
    return null;
  }
  if (action === "e") x.e = Number(value);
  else {
    const season = info && info.seasons.find(y => y.n === x.s);
    if (season && x.e >= season.count) {
      const aired = !info.last || info.last.s > x.s;
      if (!aired || !info.seasons.some(y => y.n === x.s + 1)) return null;
      x.s++; x.e = 1;
    } else x.e++;
  }
  x.fresh = false;
  if (x.s === before.s && x.e < before.e) {
    if (x.status === "Finished" && !caughtUp(x, info)) x.status = "Watching";
    return { undo: true, s: x.s, to: x.e };
  }
  if (x.s === before.s && x.e === before.e) return null;
  x.status = info && info.ended && caughtUp(x, info) ? "Finished" : "Watching";
  return { s: x.s, from: x.s === before.s ? before.e + 1 : 1, to: x.e };
}
// One automatic diary entry per show, season and day.
async function record(request, env, x, change) {
  if (!change || !x.tmdb) return;
  const day = today(request);
  const row = await env.DB.prepare("SELECT id, first_e, e FROM diary WHERE tmdb = ?1 AND watched = ?2 AND s = ?3 AND auto = 1").bind(x.tmdb, day, change.s).first();
  if (change.undo) {
    if (!row) return;
    if (row.first_e > change.to) await env.DB.prepare("DELETE FROM diary WHERE id = ?1").bind(row.id).run();
    else await env.DB.prepare("UPDATE diary SET e = ?2 WHERE id = ?1").bind(row.id, Math.min(row.e, change.to)).run();
  } else if (row) {
    await env.DB.prepare("UPDATE diary SET first_e = ?2, e = ?3 WHERE id = ?1").bind(row.id, Math.min(row.first_e, change.from), Math.max(row.e, change.to)).run();
  } else {
    await env.DB.prepare("INSERT INTO diary (tmdb, name, poster, watched, s, e, note, rewatch, first_e, auto) VALUES (?1, ?2, ?3, ?4, ?5, ?6, '', 0, ?7, 1)")
      .bind(x.tmdb, x.name, x.poster, day, change.s, change.to, change.from).run();
  }
}
// Read, change and save the list, retrying if it changed in between. change() returns false to skip saving.
async function saveList(env, change) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readList(env);
    const all = current.shows || [];
    if (change(all) === false) return true;
    const done = await env.DB.prepare("UPDATE list SET data = ?1, version = version + 1 WHERE id = 1 AND version = ?2")
      .bind(JSON.stringify(all.map(clean)), current.version).run();
    if (done.meta.changes) return true;
  }
  return false;
}
function toTop(all, x) { all.splice(all.indexOf(x), 1); all.unshift(x); }
// Latest aired episode, stored as "season.episode".
function airKey(info) { return info && info.last ? info.last.s + "." + info.last.e : undefined; }
function newer(a, b) {
  const [s, e] = a.split(".").map(Number), [bs, be] = b.split(".").map(Number);
  return s > bs || (s === bs && e > be);
}
// Scheduled: shows with newly aired episodes go to the top. 40 per run, to stay within request limits.
async function checkNewEpisodes(env, time) {
  const tracked = ((await readList(env)).shows || []).filter(x => x.tmdb);
  if (!tracked.length) return;
  const start = tracked.length > 40 ? (Math.floor(time / 21600000) * 40) % tracked.length : 0;
  const batch = tracked.slice(start).concat(tracked.slice(0, start)).slice(0, 40);
  const infos = new Map(await Promise.all(batch.map(async x => [x.id, await showInfo(env, x.tmdb)])));
  await saveList(env, all => {
    const moved = [];
    let changed = false;
    for (const x of all) {
      const info = infos.get(x.id), key = airKey(info);
      if (!key) continue;
      const isNew = !!x.aired && newer(key, x.aired);
      if (x.aired !== key) { x.aired = key; changed = true; }
      if (x.status === "Finished" && (!info.ended || !caughtUp(x, info))) { x.status = "Watching"; changed = true; }
      if (isNew) { x.fresh = true; moved.push(x); }
    }
    for (const x of moved.reverse()) toTop(all, x);
    return changed || moved.length > 0;
  });
}
async function diaryList(env, url) {
  const page = Math.min(9999, Math.max(1, Math.floor(Number(url.searchParams.get("page"))) || 1));
  const rows = (await env.DB.prepare("SELECT * FROM diary ORDER BY watched DESC, id DESC LIMIT 51 OFFSET ?1").bind((page - 1) * 50).all()).results;
  let month = "", items = "";
  for (const x of rows.slice(0, 50)) {
    const m = new Date(x.watched + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    if (m !== month) { month = m; items += "<h2>" + esc(m) + "</h2>"; }
    items += entryHtml(x, "diary", true);
  }
  const pager = (page > 1 ? '<a href="/?tab=diary&page=' + (page - 1) + '">← Newer</a> ' : "") + (rows.length > 50 ? '<a href="/?tab=diary&page=' + (page + 1) + '">Older →</a>' : "");
  return "<style>h2{font-size:1rem;margin:1rem 0 .3rem}</style>" + (items || "<p>No entries yet.</p>") + "<p>" + pager + "</p>" + DIARY_SCRIPT;
}
