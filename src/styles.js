export const CSS = [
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
  "p,footer{color:var(--muted);font-size:.85rem}",
  "img{width:80px;height:120px;object-fit:cover;border-radius:4px;flex:none}",
  "a{color:inherit;text-decoration:none}",
  "nav{gap:.25rem;justify-content:space-between;flex-wrap:nowrap;overflow-x:auto}nav a{font-size:.8125rem;padding:.2rem 0}",
  ".act{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.4rem}",
  ".top{display:flex;justify-content:space-between;align-items:baseline}",
  ".logout{display:inline}.logout button{border:0;padding:0;min-width:0;border-radius:0}"
].join("\n");
export const CONTROLS = "#edit,.act{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.5rem}#edit p{margin:0}button,select{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:.35rem .7rem;cursor:pointer}";
// Diary: a private log of what was watched and when.
export const DIARY_CSS = ".entry{border-top:1px solid var(--line);padding:.6rem 0;display:flex;gap:.8rem}.entry>div{flex:1;min-width:0}.entry img{width:46px;height:69px;object-fit:cover;border-radius:4px;flex:none}.entry p{margin:.2rem 0;white-space:pre-wrap;overflow-wrap:anywhere}.entry small{color:var(--muted)}.entry button,.log button{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:.3rem .7rem;cursor:pointer}.log{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}.log input,.log textarea{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:.35rem .5rem}.log .se{display:flex;gap:1rem;width:100%}.log input[type=number]{width:5rem}.log textarea{width:100%;box-sizing:border-box}";
