{
const CATS = {
  flash: ["מבזקים", "⚡", "--c1"],
  sec: ["ביטחון ופוליטיקה", "🛡️", "--c2"],
  econ: ["כלכלה", "💰", "--c3"],
  tech: ["טכנולוגיה ופריצות דרך", "🔬", "--c4"],
  jew: ["ציבור חרדי ויהדות", "📜", "--c5"],
};
const JEW_WORLD = "יהודים בעולם";
const ORDER = ["flash", "sec", "econ", "tech", "jew"];
const KEEP = 72 * 3600e3;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");

let D = { items: [] };
let view = "il", chat = null, expanded = new Set(), openThreads = new Set(), showLow = false;
let P = { cats: {}, tags: {}, src: {}, hidden: [], seen: {}, fs: 16 };
try { const s = JSON.parse(localStorage.getItem("np") || "null"); if (s) P = Object.assign(P, s); } catch (e) {}
const save = () => { try { localStorage.setItem("np", JSON.stringify(P)); } catch (e) {} };
document.documentElement.style.setProperty("--fs", P.fs + "px");
const THEMES = { light: "בהיר", dark: "כהה", auto: "לפי הטלפון" };
if (!P.theme) P.theme = "light";
document.documentElement.dataset.theme = P.theme;

const catName = (it) => (it.cat === "jew" && it.region === "world" ? JEW_WORLD : (CATS[it.cat] || CATS.flash)[0]);
const catName2 = (r, c) => (c === "jew" && r === "world" ? JEW_WORLD : CATS[c][0]);
const when = (it) => { const p = Date.parse(it.published); return isNaN(p) ? it.batch || 0 : p; };
const hm = (ms) => new Date(ms).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
function dayLabel(ms) {
  const d = new Date(ms), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return "היום";
  if (d.toDateString() === y.toDateString()) return "אתמול";
  return d.toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "numeric" });
}
const clamp = (v) => Math.max(-20, Math.min(20, v));
function bump(o, k, d) { if (!k) return; o[k] = clamp((o[k] || 0) + d); if (Math.abs(o[k]) < 0.05) delete o[k]; }
function score(it) {
  let s = (P.cats[it.region + "/" + it.cat] || 0) * 0.6 + (P.src[it.source] || 0) * 0.3;
  (it.tags || []).forEach((t) => (s += (P.tags[t] || 0) * 0.5));
  return s;
}
function learn(it, kind) {
  const w = { open: [1, 1, 0.5], link: [2, 2, 1], nope: [-1.5, -3, -0.5], undo: [1.5, 3, 0.5] }[kind];
  bump(P.cats, it.region + "/" + it.cat, w[0]);
  (it.tags || []).forEach((t) => bump(P.tags, t, w[1]));
  bump(P.src, it.source, w[2]);
  if (kind === "nope") P.hidden = [...P.hidden, it.id].slice(-500);
  if (kind === "undo") P.hidden = P.hidden.filter((x) => x !== it.id);
  save();
}
function toast(t) { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2400); }
const live = () => { const now = Date.now(); return (D.items || []).filter((it) => now - (it.batch || when(it)) < KEEP); };
const inChat = (r, c) => live().filter((it) => it.region === r && it.cat === c).sort((a, b) => when(a) - when(b));

function img(src, fallback, cls) {
  const u = safeUrl(src);
  if (!u) return `<span aria-hidden="true">${esc(fallback)}</span>`;
  return `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fb="${esc(fallback)}" class="${cls || ""}">`;
}
document.addEventListener("error", (e) => {
  const t = e.target;
  if (t.tagName === "IMG" && t.dataset.fb !== undefined) { const s = document.createElement("span"); s.textContent = t.dataset.fb; t.replaceWith(s); }
}, true);

function setHeader(title, sub, back) {
  $("title").textContent = title; $("sub").textContent = sub || "";
  $("back").classList.toggle("hide", !back);
  $("bnav").classList.toggle("hide", !!back);
}
function updLine() {
  if (!D.updated) return "";
  return `עודכן ${dayLabel(D.updated)} ב-${hm(D.updated)}` + (D.next ? ` · הבא ב-${hm(D.next)}` : "");
}

// ----- מסכים -----
function renderList(region) {
  const rows = ORDER.map((c) => {
    const ms = inChat(region, c), last = ms[ms.length - 1], seen = P.seen[region + "/" + c] || 0;
    return { c, last, un: ms.filter((m) => (m.batch || 0) > seen && !P.hidden.includes(m.id)).length, s: P.cats[region + "/" + c] || 0 };
  }).sort((a, b) => b.s - a.s || (b.last ? when(b.last) : 0) - (a.last ? when(a.last) : 0));
  const html = rows.map(({ c, last, un }) => {
    const col = `var(${CATS[c][2]})`;
    return `<button class="row" data-chat="${region}/${c}">
      <div class="rimg" style="background:${col}">${last ? img(last.image, CATS[c][1]) : `<span>${CATS[c][1]}</span>`}</div>
      <div class="rt"><div class="r1"><b>${esc(catName2(region, c))}</b><time class="${un ? "un" : ""}">${last ? esc(hm(when(last))) : ""}</time></div>
      <div class="r2"><span class="pv">${last ? esc(last.title) : "עוד אין ידיעות"}</span>${un ? `<span class="cnt">${un}</span>` : ""}</div></div></button>`;
  }).join("");
  return html + `<div class="foot">${esc(updLine())}</div>`;
}
function renderTop() {
  const items = live().filter((i) => i.top).sort((a, b) => (a.top || 99) - (b.top || 99)).slice(0, 5);
  if (!items.length) return `<div class="empty">עוד אין ידיעות. הן יגיעו באיסוף הקרוב.</div>`;
  const cards = items.map((it) => `<button class="tcard" data-open="${esc(it.id)}">
    <div class="tw"><div><div class="tc1"><span>${esc(catName(it))} · ${it.region === "il" ? "בארץ" : "בעולם"}</span><span>${it.others && it.others.length ? it.others.length + 1 + " מקורות" : esc(it.source)}</span></div>
    <h3>${esc(it.title)}</h3></div>${it.image ? `<div class="timg">${img(it.image, "")}</div>` : ""}</div></button>`).join("");
  return `<div class="lh">הכי חשוב מאז העדכון${D.updated ? " של " + esc(hm(D.updated)) : ""}</div>${cards}
    <div class="done"><b>זה כל החשוב לעכשיו</b><span>${D.next ? "העדכון הבא יגיע ב-" + esc(hm(D.next)) : ""}</span></div>`;
}
function renderDrama() {
  const items = live().filter((i) => i.dramatic && !P.hidden.includes(i.id)).sort((a, b) => when(b) - when(a));
  P.seen.drama = Date.now(); save(); dot();
  const note = `<div class="quiet"><b>כשאין חדשות דרמטיות</b>הלשונית נשארת שקטה, בלי נקודה. בדיקה לאירועים דרמטיים רצה כל שעה${D.dramaCheck ? ", האחרונה ב-" + esc(hm(D.dramaCheck)) : ""}.</div>`;
  if (!items.length) return note;
  return `<div class="lh">ידיעות דרמטיות מהארץ ומהעולם</div>` + items.map((it) => `<button class="row" data-open="${esc(it.id)}">
    <div class="rimg" style="background:var(--dram)">${img(it.image, "!")}</div>
    <div class="rt"><div class="r1"><b>${esc(it.title)}</b><time class="un">${esc(hm(when(it)))}</time></div>
    <div class="r2"><span class="pv">${esc(it.summary)} · ${it.region === "il" ? "בארץ" : "בעולם"}, ${esc(catName(it))}</span></div></div></button>`).join("") + note;
}
function renderMe() {
  const cats = [];
  for (const r of ["il", "world"]) for (const c of ORDER) cats.push({ n: (r === "il" ? "בארץ · " : "בעולם · ") + catName2(r, c), v: P.cats[r + "/" + c] || 0 });
  cats.sort((a, b) => b.v - a.v);
  const bars = cats.map((c) => `<div class="mbar"><span>${esc(c.n)}</span><div class="mtr"><i style="width:${Math.round((c.v + 20) / 40 * 100)}%"></i></div></div>`).join("");
  const t = Object.entries(P.tags);
  const chip = ([k]) => `<button data-tag="${esc(k)}">${esc(k)} ✕</button>`;
  const up = t.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 30).map(chip).join("") || `<span class="note">עוד לא למדתי. פתח כמה ידיעות.</span>`;
  const dn = t.filter((x) => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 30).map(chip).join("") || `<span class="note">עוד אין.</span>`;
  return `<div class="lh">מה למדתי עליך</div><p class="note">כל ידיעה שאתה פותח, כתבה מלאה שאתה קורא או "לא מעניין" מלמדים אותי. הצ'אטים שמעניינים אותך עולים למעלה, ומה שפחות מעניין מתקפל.</p>
    <div class="mebox">${bars}</div>
    <div class="lh">נושאים שמעניינים אותך (לחיצה מוחקת)</div><div class="chips">${up}</div>
    <div class="lh">פחות מעניין אותך (לחיצה מוחקת)</div><div class="chips">${dn}</div>
    <div class="lh">התאמה אישית</div><div class="mset">
      <button data-act="theme">מצב תצוגה<b>${THEMES[P.theme] || "בהיר"}</b></button>
      <button data-act="font">גודל כתב<b>${P.fs >= 18 ? "גדול" : "רגיל"}</b></button>
      <button data-act="hidden">ידיעות שהסתרתי<b>${P.hidden.length}</b></button>
      <button data-act="reset" id="reset">להתחיל ללמוד מחדש<b>איפוס</b></button>
    </div><p class="note">${esc(updLine())}</p>`;
}
function bubble(it) {
  const open = expanded.has(it.id), url = safeUrl(it.url);
  const col = `var(${(CATS[it.cat] || CATS.flash)[2]})`;
  const imgs = (it.images && it.images.length ? it.images : it.image ? [it.image] : []).slice(0, 2);
  const two = imgs.length ? `<div class="two${imgs.length === 1 ? " one" : ""}">${imgs.map((u) => `<div>${img(u, "")}</div>`).join("")}</div>` : "";
  const foot = (cls) => `<div class="bf ${cls}"><button data-a="more">${open ? "הצג פחות" : "קרא עוד"}</button>
    ${url ? `<a data-a="link" href="${esc(url)}" target="_blank" rel="noopener">לכתבה המלאה ↗</a>` : ""}
    <button class="ni" data-a="nope">לא מעניין</button><time>${esc(hm(when(it)))}</time></div>`;
  const others = (it.others || []).filter((o) => o && o.source);
  const thread = others.length ? `<div class="thread${openThreads.has(it.id) ? " open" : ""}" data-id="${esc(it.id)}">
    <button class="tbtn" data-a="thread">עוד ${others.length} מקורות ${openThreads.has(it.id) ? "▴" : "▾"}</button>
    <div class="quotes">${others.map((o) => { const u = safeUrl(o.url); return `<${u ? `a href="${esc(u)}" target="_blank" rel="noopener"` : "div"} class="quote"><b>${esc(o.source)}</b><span>${esc(o.line || "")}</span></${u ? "a" : "div"}>`; }).join("")}</div></div>` : "";
  return `<div class="bub${open ? " open" : ""}${it.dramatic ? " drama" : ""}" data-id="${esc(it.id)}">
    <div class="bsrc" style="color:${col}">${esc(it.source || "")}${it.dramatic ? '<span class="tagd">דרמטי</span>' : ""}</div>
    <div class="bmain"><div class="btxt"><h4>${esc(it.title)}</h4><p class="sum">${esc(it.summary)}</p>${foot("")}</div>
    ${imgs.length ? `<div class="bimg">${img(imgs[0], (CATS[it.cat] || CATS.flash)[1])}</div>` : ""}</div>
    <div class="exp">${String(it.detail || "").split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")}${two}
    <div class="kws">${(it.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}</div></div>
    ${foot("bfo")}</div>${thread}`;
}
function renderChat() {
  const [r, c] = chat, ms = inChat(r, c);
  setHeader(catName2(r, c), (r === "il" ? "בארץ" : "בעולם") + " · " + ms.length + " ידיעות", true);
  let html = "", lastDay = "", lastBatch = 0, lows = 0;
  for (const m of ms) {
    if (P.hidden.includes(m.id)) { html += `<div class="gone" data-id="${esc(m.id)}">הוסתר: ${esc(m.title)} <button data-a="undo">בטל</button></div>`; continue; }
    if (score(m) < -4 && !showLow) { lows++; continue; }
    const d = dayLabel(when(m)); if (d !== lastDay) { html += `<div class="day">${esc(d)}</div>`; lastDay = d; }
    if (m.batch && lastBatch && m.batch !== lastBatch) html += `<div class="upd">עדכון ${esc(hm(m.batch))}</div>`;
    lastBatch = m.batch || lastBatch;
    html += bubble(m);
  }
  if (lows) html += `<button class="fold" data-a="low">הצג ${lows} ידיעות שפחות מעניינות אותך</button>`;
  html += ms.length ? `<div class="done"><b>סיימת את העדכון ב${esc(catName2(r, c))}</b><span>${D.next ? "העדכון הבא יגיע ב-" + esc(hm(D.next)) : ""}</span></div>`
    : `<div class="empty">עוד אין כאן ידיעות.</div>`;
  return html;
}
function render(keepScroll) {
  const m = $("main"), y = m.scrollTop;
  document.querySelectorAll(".bnav button").forEach((b) => b.classList.toggle("on", b.dataset.v === view));
  if (chat) { m.className = "wall"; m.innerHTML = renderChat(); }
  else {
    m.className = "";
    setHeader("בקצרה", "", false);
    m.innerHTML = view === "top" ? renderTop() : view === "drama" ? renderDrama() : view === "me" ? renderMe() : renderList(view);
  }
  if (keepScroll) m.scrollTop = y;
}
function dot() {
  const seen = P.seen.drama || 0;
  $("ddot").classList.toggle("hide", !live().some((i) => i.dramatic && (i.batch || when(i)) > seen && !P.hidden.includes(i.id)));
}
function openChat(r, c, scrollToId) {
  if (!chat) { try { history.pushState({ c: 1 }, ""); } catch (e) {} }
  chat = [r, c]; showLow = false; render();
  const m = $("main");
  if (scrollToId) { const el = m.querySelector(`.bub[data-id="${CSS.escape(scrollToId)}"]`); if (el) { expanded.add(scrollToId); render(); const e2 = m.querySelector(`.bub[data-id="${CSS.escape(scrollToId)}"]`); e2 && e2.scrollIntoView({ block: "start" }); return; } }
  m.scrollTop = m.scrollHeight;
}
function closeChat() {
  if (!chat) return;
  P.seen[chat.join("/")] = Date.now(); save(); chat = null; render();
}

// ----- לחיצות -----
document.addEventListener("click", (e) => {
  const nb = e.target.closest(".bnav button");
  if (nb) { view = nb.dataset.v; chat = null; render(); $("main").scrollTop = 0; return; }
  if (e.target.closest("#back")) { try { history.back(); } catch (x) { closeChat(); } return; }
  const row = e.target.closest("[data-chat]");
  if (row) { const [r, c] = row.dataset.chat.split("/"); openChat(r, c); return; }
  const op = e.target.closest("[data-open]");
  if (op) { const it = (D.items || []).find((x) => x.id === op.dataset.open); if (it) openChat(it.region, it.cat, it.id); return; }
  const tag = e.target.closest("[data-tag]");
  if (tag) { delete P.tags[tag.dataset.tag]; save(); render(true); return; }
  const act = e.target.closest("[data-act]");
  if (act) {
    const k = act.dataset.act;
    if (k === "theme") { const o = ["light", "dark", "auto"]; P.theme = o[(o.indexOf(P.theme) + 1) % 3]; document.documentElement.dataset.theme = P.theme; save(); render(true); }
    if (k === "font") { P.fs = P.fs >= 18 ? 16 : 18; document.documentElement.style.setProperty("--fs", P.fs + "px"); save(); render(true); }
    if (k === "hidden") { P.hidden = []; save(); render(true); toast("כל הידיעות שהוסתרו חזרו"); }
    if (k === "reset") {
      if (act.dataset.arm !== "1") { act.dataset.arm = "1"; act.querySelector("b").textContent = "לחץ שוב לאישור"; return; }
      P = { cats: {}, tags: {}, src: {}, hidden: [], seen: P.seen, fs: P.fs, theme: P.theme }; save(); render(true); toast("התחלתי ללמוד מחדש");
    }
    return;
  }
  const a = e.target.closest("[data-a]");
  if (!a) return;
  const k = a.dataset.a;
  if (k === "low") { showLow = true; render(true); return; }
  const host = a.closest("[data-id]"); if (!host) return;
  const it = (D.items || []).find((x) => x.id === host.dataset.id); if (!it) return;
  if (k === "more") { if (expanded.has(it.id)) expanded.delete(it.id); else { expanded.add(it.id); if (!it._o) { it._o = 1; learn(it, "open"); } } render(true); }
  if (k === "link") learn(it, "link");
  if (k === "nope") { learn(it, "nope"); render(true); }
  if (k === "undo") { learn(it, "undo"); render(true); }
  if (k === "thread") { openThreads.has(it.id) ? openThreads.delete(it.id) : openThreads.add(it.id); render(true); }
});
addEventListener("popstate", () => { if (chat) closeChat(); });

// ----- טעינה -----
async function load() {
  try {
    const r = await fetch("data/news.json?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw 0;
    const d = await r.json();
    if (d && Array.isArray(d.items)) { D = d; try { localStorage.setItem("nd", JSON.stringify(d)); } catch (e) {} }
  } catch (e) {
    try { const c = JSON.parse(localStorage.getItem("nd") || "null"); if (c && !D.items.length) D = c; } catch (e2) {}
  }
  dot(); render(true);
}
render();
load();
setInterval(() => { if (document.visibilityState === "visible") load(); }, 5 * 60e3);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") load(); });
}
