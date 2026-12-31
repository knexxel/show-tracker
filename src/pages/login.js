export function loginPage(message, status) {
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Log in</title><style>'
    + ':root{color-scheme:light dark}body{margin:0 auto;max-width:20rem;padding:3rem 1rem;font:16px/1.5 system-ui,sans-serif}h1{font-size:1.25rem}input,button{font:inherit;width:100%;box-sizing:border-box;padding:.6rem;border-radius:8px;border:1px solid #8886;margin-bottom:.5rem}</style></head><body>'
    + '<h1>Log in</h1><form method="post" action="/login"><input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Access code" aria-label="Access code" required autofocus><button>Log in</button></form>'
    + '<p>' + message + '</p><a href="/">Back to the list</a></body></html>', { status, headers: { "content-type": "text/html;charset=utf-8" } });
}
