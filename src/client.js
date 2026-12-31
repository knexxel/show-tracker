// Submit on dropdown change, save without adding history entries, and make Back return to the previous page.
// The forms and links still work without JavaScript.
function editScript() {
  document.addEventListener("change", event => {
    const select = event.target.closest('form[action="/edit"] select');
    if (!select || !select.form.elements.changed) return;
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
    // After adding from the front page, open the tab the show went to.
    const added = data.get("do") === "add" && !data.get("back");
    const target = "/" + (added ? "?tab=" + data.get("status").toLowerCase().replaceAll(" ", "-") : data.get("back"));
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
export function suggestScript() {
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
export const EDIT_SCRIPT = "<script>(" + editScript.toString() + ")()</script>";
export const DIARY_SCRIPT = "<script>document.addEventListener('submit',e=>{const b=e.submitter;if(b&&b.value==='delete'&&!confirm('Delete this diary entry?'))e.preventDefault()})</script>";
