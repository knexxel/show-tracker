import { BACK, page } from "../layout.js";

export function loginPage(message, status) {
  return page("Log in", BACK + "<h1>Log in</h1>"
    + '<form method="post" action="/login" class="bar act"><input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Access code" aria-label="Access code" required autofocus><button>Log in</button></form>'
    + '<p class="muted">' + message + "</p>", status);
}
