// Kasumi design language: near-black surfaces, one red accent, grey secondary text.
export const CSS = `
:root{color-scheme:dark;--bg:#141414;--surface:#1e1e1e;--raised:#222;--raised-2:#2a2a2a;--border:#303030;--line:#333;--accent:#e50914;--text:#fff;--text-2:#e5e5e5;--muted:#aaa;--dim:#777;--star:#f5c518}
*{box-sizing:border-box}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
body{margin:0 auto;max-width:40rem;padding:0 16px 40px;background:var(--bg);color:var(--text-2);font:14px/1.5 'Helvetica Neue',sans-serif}
h1{font-size:1.2rem;font-weight:700;line-height:1.3;color:var(--text);margin:0;overflow-wrap:anywhere}
h2{font-size:15px;font-weight:600;color:var(--text);margin:20px 0 8px}
p{margin:8px 0;color:var(--muted);overflow-wrap:anywhere}
a{color:inherit;text-decoration:none}
form{margin:0}
input,select,textarea,button{font:inherit;color:var(--text);background:var(--raised);border:1px solid var(--line);border-radius:8px;padding:8px 12px;min-height:38px}
input::placeholder,textarea::placeholder{color:var(--dim)}
select option{background:var(--raised)}
input[type=checkbox]{width:18px;height:18px;min-height:0;padding:0;accent-color:var(--accent)}
button{cursor:pointer;font-weight:700;min-width:44px}
button:active,a:active{opacity:.7}
button[value=add],button[value=next],.bar button{background:var(--accent);border-color:var(--accent);color:#fff}
button.plain{background:none;border:0;padding:0;min-height:0;min-width:0;color:var(--muted);font-weight:400}
.muted,small{color:var(--dim);font-size:12px}
.top{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0 10px;background:var(--bg)}
.top h1{font-size:1.3rem;font-weight:900;color:var(--accent);text-transform:uppercase;letter-spacing:.02em}
.back{display:inline-flex;align-items:center;min-height:40px;color:var(--muted);font-weight:600}
.bar{display:flex;gap:8px;margin-top:4px}
.bar input{flex:1;min-width:0}
#results:not(:empty){background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:6px;margin-top:8px}
nav{display:flex;gap:8px;margin:12px 0 4px;overflow-x:auto;scrollbar-width:none}
nav a{flex:none;padding:6px 14px;border-radius:999px;background:var(--raised);color:var(--muted);font-size:13px;font-weight:600;white-space:nowrap}
nav a[aria-current]{background:var(--accent);color:#fff}
.entry{display:flex;gap:12px;background:var(--surface);border-radius:8px;padding:12px;margin:8px 0}
.entry>div{flex:1;min-width:0;overflow-wrap:anywhere}
.entry b{color:var(--text);font-size:15px;font-weight:700}
.poster{display:block;flex:none;width:64px;height:auto;aspect-ratio:2/3;object-fit:cover;border-radius:6px;background:var(--raised-2)}
.act{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.act button{min-height:36px}
.note{white-space:pre-wrap;margin:4px 0;color:var(--text-2)}
.head{display:flex;gap:12px;margin-top:8px}
.head>div{flex:1;min-width:0}
.head .poster{width:110px}
.head h1{font-size:1.3rem}
.year{color:var(--dim);font-size:13px;margin-top:4px}
.rating{color:var(--star);font-weight:700;margin-top:4px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.chip,.badge{display:inline-block;background:var(--raised-2);color:var(--text-2);border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600}
.badge{margin-top:8px}
.log{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--surface);border-radius:8px;padding:12px;margin-top:8px}
.log label{display:flex;align-items:center;gap:6px;color:var(--muted)}
.log .se{display:flex;gap:12px;width:100%;flex-wrap:wrap}
.log input[type=number]{width:76px}
.log textarea{width:100%}
details{background:var(--surface);border-radius:8px;margin:8px 0;padding:0 12px}
summary{padding:12px 0;font-weight:600;color:var(--text);cursor:pointer}
summary small{font-weight:400}
details[open]>summary{border-bottom:1px solid var(--border);margin-bottom:4px}
ul{list-style:none;margin:0;padding:0}
li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;border-top:1px solid var(--border);padding:10px 0}
li span{min-width:0;overflow-wrap:anywhere}
li span+span{color:var(--dim);font-size:12px;text-align:right;white-space:nowrap}
.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(105px,1fr));gap:8px;padding-bottom:12px}
.art{width:100%;aspect-ratio:2/3;height:auto;object-fit:cover;border-radius:8px;background:var(--raised-2)}
.art.wide{aspect-ratio:16/9;grid-column:1/-1}
`;
