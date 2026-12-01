// Scaffolding until the design session builds the slice's screen: upload UOB downloads, see each
// month by category, set the caps. Deliberately unstyled. Delete it when the real screen lands.

export const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Finances</title></head>
<body>
<h1>Finances</h1>
<p><input type="file" id="files" accept="application/pdf" multiple> <span id="status"></span></p>
<div id="months"></div>
<script>
const $ = (s) => document.querySelector(s);
const money = (c) => (c < 0 ? "−" : "") + "$" + (Math.abs(c) / 100).toFixed(2);
async function json(url, opts) {
  const r = await fetch(url, opts);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.status);
  return j;
}
$("#files").addEventListener("change", async (e) => {
  for (const f of e.target.files) {
    $("#status").textContent = "Reading " + f.name + "…";
    try {
      const r = await json("/api/import", { method: "POST", headers: { "content-type": "application/pdf" }, body: f });
      $("#status").textContent = f.name + ": " + r.kind + ", " + r.added + " new, " + r.matched + " matched, " + r.known + " already here" +
        (r.sorted || r.unsure ? ", Claude sorted " + r.sorted + " (unsure of " + r.unsure + ")" : "") + (r.claude ? ". Claude: " + r.claude : "") + (r.stray ? ", " + r.stray + " lines unread" : "");
    } catch (err) { $("#status").textContent = f.name + ": " + err.message; }
  }
  load();
});
async function setCap(cat, input) {
  const v = input.value.trim();
  await json("/api/caps/" + cat, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ amount: v === "" ? null : Math.round(Number(v) * 100) }) });
  load();
}
async function load() {
  const { categories, months } = await json("/api/months");
  const now = await json("/api/months/now");
  const caps = Object.fromEntries(now.spending.map((s) => [s.category, s.cap]));
  let h = "<table border=1 cellpadding=4><tr><th>Month</th>" + categories.map((c) => "<th>" + c.name + "</th>").join("") + "</tr>";
  h += "<tr><td>Cap</td>" + categories.map((c) => "<td>" + (c.capped ? '<input size=6 data-cat="' + c.key + '" value="' + (caps[c.key] == null ? "" : (caps[c.key] / 100).toFixed(2)) + '">' : "") + "</td>").join("") + "</tr>";
  for (const m of months) h += "<tr><td>" + m.month + "</td>" + m.spending.map((s) => "<td>" + money(s.spent) + "</td>").join("") + "</tr>";
  $("#months").innerHTML = h + "</table>";
  for (const i of document.querySelectorAll("input[data-cat]")) i.addEventListener("change", () => setCap(i.dataset.cat, i));
}
load();
</script>
</body></html>`;
