// Tweetshelf: interfaz en JS sin dependencias.
import { parseFile, normalizeGeneric } from "./importers.js";

const $ = (s, el = document) => el.querySelector(s);
const api = async (path, opts = {}) => {
  const r = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (r.status === 401) { location.href = "/login"; throw new Error("Sesión caducada"); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || r.statusText);
  return r.json();
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Quita el Markdown de un texto para mostrarlo en una línea.
const plainMd = (s) => String(s ?? "").replace(/!\[[^\]]*\]\([^)]*\)?/g, "").replace(/\[([^\]]*)\]\([^)]*\)?/g, "$1")
  .replace(/(\*\*|~~|`)/g, "").replace(/(^|\n)\s*(#{1,6}|>|[-*]|\d+[.)])\s+/g, "$1");
const favicon = (d) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=64`;
const readMins = (w) => (w ? Math.max(1, Math.round(w / 230)) : null);
// Iconos de Tabler (https://tabler.io/icons), en línea para no depender de nada externo.
const ICONS = {
  star: '<path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z"/>',
  check: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M9 12l2 2l4 -4"/>',
  close: '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>',
  archive: '<path d="M3 4m0 2a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v0a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-10"/><path d="M10 12h4"/>',
  x: '<path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/>',
  link: '<path d="M9 15l6 -6"/><path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"/><path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"/>',
  external: '<path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6"/><path d="M11 13l9 -9"/><path d="M15 4h5v5"/>',
  quote: '<path d="M10 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"/><path d="M19 11h-4a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h3a1 1 0 0 1 1 1v6c0 2.667 -1.333 4.333 -4 5"/>',
  dots: '<path d="M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  trash: '<path d="M4 7l16 0"/><path d="M10 11l0 6"/><path d="M14 11l0 6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"/>',
  books: '<path d="M5 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -14"/><path d="M9 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -14"/><path d="M5 8h4"/><path d="M9 16h4"/><path d="M13.803 4.56l2.184 -.53c.562 -.135 1.133 .19 1.282 .732l3.695 13.418a1.02 1.02 0 0 1 -.634 1.219l-.133 .041l-2.184 .53c-.562 .135 -1.133 -.19 -1.282 -.732l-3.695 -13.418a1.02 1.02 0 0 1 .634 -1.219l.133 -.041"/><path d="M14 9l4 -1"/><path d="M16 16l3.923 -.98"/>',
  inbox: '<path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12"/><path d="M4 13h3l3 3h4l3 -3h3"/>',
  'file-text': '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2"/><path d="M9 9l1 0"/><path d="M9 13l6 0"/><path d="M9 17l6 0"/>',
  message: '<path d="M8 9h8"/><path d="M8 13h6"/><path d="M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12"/>',
  note: '<path d="M13 20l7 -7"/><path d="M13 20v-6a1 1 0 0 1 1 -1h6v-7a2 2 0 0 0 -2 -2h-12a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7"/>',
  hash: '<path d="M5 9l14 0"/><path d="M5 15l14 0"/><path d="M11 4l-4 16"/><path d="M17 4l-4 16"/>',
  moon: '<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008"/>',
  sun: '<path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7"/>',
  plus: '<path d="M12 5l0 14"/><path d="M5 12l14 0"/>',
  'arrows-shuffle': '<path d="M18 4l3 3l-3 3"/><path d="M18 20l3 -3l-3 -3"/><path d="M3 7h3a5 5 0 0 1 5 5a5 5 0 0 0 5 5h5"/><path d="M21 7h-5a4.978 4.978 0 0 0 -3 1m-4 8a4.984 4.984 0 0 1 -3 1h-3"/>',
  'chevron-right': '<path d="M9 6l6 6l-6 6"/>',
  download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"/><path d="M7 11l5 5l5 -5"/><path d="M12 4l0 12"/>',
  logout: '<path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2"/><path d="M9 12h12l-3 -3"/><path d="M18 15l3 -3"/>',
  'menu-2': '<path d="M4 6l16 0"/><path d="M4 12l16 0"/><path d="M4 18l16 0"/>',
  play: '<path d="M7 4v16l13 -8z"/>',
  home: '<path d="M5 12l-2 0l9 -9l9 9l-2 0"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7"/><path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
// Los iconos fijos de la página (marca, Añadir, menú…) se pintan aquí, sin repetir los paths en el HTML.
document.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
const isXDomain = (d) => /^(www\.)?(x|twitter)\.com$/.test(d || "");
// X sirve las miniaturas de vídeo y de GIF desde rutas propias: la URL basta para saber qué es.
const mediaKind = (url) => /\/tweet_video_thumb\//.test(url) ? "gif"
  : /\/(amplify|ext_tw)_video_thumb\//.test(url) ? "video" : "photo";
// Las imágenes de X pasan por el Worker (/img): pedidas desde aquí a pbs.twimg.com, no se ven.
const pic = (url) => /^https:\/\/pbs\.twimg\.com\//.test(url || "") ? `/img?u=${encodeURIComponent(url)}` : url;
const statusUrl = (handle, id) => handle ? `https://x.com/${handle}/status/${id}` : `https://x.com/i/status/${id}`;
const hue = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
// Los ids de X llevan la fecha dentro (snowflake).
const tweetDate = (id) => {
  try { return new Date(Number((BigInt(id) >> 22n) + 1288834974657n)); } catch { return null; }
};
const fmtDate = (d) => d && !isNaN(d) ? d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "";

// Estantería y marcas de la barra lateral. «Por leer» vive en su caja, arriba.
const SHELF = [["all", "inbox", "Todo"], ["articles", "file-text", "Artículos de X"], ["tweets", "message", "Tuits"]];
const MARKS = [["favorites", "star", "Favoritos"], ["notes", "note", "Con notas"], ["archived", "archive", "Archivados"]];
const FACET_MAX = { tags: 8, authors: 5 };
const SOURCE_LABEL = { like: "me gusta", bookmark: "guardado", quoted: "citado", link: "añadido a mano" };

// Tarjetas o lista: la última que eligió la persona (si el navegador deja guardarla).
const loadLayout = () => { try { return localStorage.getItem("layout") === "list" ? "list" : "cards"; } catch { return "cards"; } };
// La portada por defecto es Inicio: lo que se está leyendo, lo último guardado y la cola.
const state = { view: "home", home: null, stats: null, q: "", tag: "", author: "", sort: "saved", layout: loadLayout(), items: [], total: 0, focus: -1, open: null };

// ------------------------------------------------------------------ carga

async function load(append = false) {
  if (state.view === "home") return renderHome();
  const p =new URLSearchParams({ view: state.view, q: state.q, tag: state.tag,
    author: state.author, sort: state.sort, offset: append ? state.items.length : 0, limit: 60 });
  const data = await api(`/api/items?${p}`);
  state.items = append ? state.items.concat(data.items) : data.items;
  state.total = data.total;
  if (!append) state.focus = -1;
  renderGrid();
}

async function loadStats() {
  const s = await api("/api/stats");
  state.stats = s;
  const row = ([k, name, label]) => `<button class="nav-row ${state.view === k ? "active" : ""}" data-view="${k}">${icon(name)}<span class="label">${label}</span>${k in s.counts ? `<span class="count">${s.counts[k]}</span>` : ""}</button>`;
  $("#shelfViews").innerHTML = [["home", "home", "Inicio"], ...SHELF].map(row).join("");
  $("#markViews").innerHTML = MARKS.map(row).join("");
  // Por leer: cuántos quedan y cuánto se tarda en leerlos (230 palabras por minuto).
  const unread = s.counts.unread;
  const hours = Math.round(s.words_unread / 230 / 60);
  $("#unreadBtn").classList.toggle("active", state.view === "unread");
  $("#unreadCount").textContent = unread ? `${unread} por leer` : "Nada por leer";
  $("#unreadTime").textContent = !unread ? "" : hours ? `unas ${hours} h de lectura` : "menos de una hora";
  renderFacets();
  $("#empty").classList.toggle("hidden", s.counts.all + s.counts.archived > 0);
  paintLastImport(s.last_import);
  if (state.view === "home") paintHome();
}

// «Última importación hoy / ayer / hace N días»; con más de 14 días se resalta.
function lastImportText(iso) {
  if (!iso) return null;
  const days = Math.floor((Date.now() - new Date(iso.replace(" ", "T") + "Z")) / 864e5);
  const when = days <= 0 ? "hoy" : days === 1 ? "ayer" : `hace ${days} días`;
  return { when, stale: days > 14 };
}
// Aviso de la barra lateral (con el botón «Importar de X») y su versión corta en el diálogo.
function paintLastImport(iso) {
  const info = lastImportText(iso);
  $("#lastImport").classList.toggle("hidden", !info);
  if (info) $("#lastImportText").innerHTML = `Última importación <b class="${info.stale ? "stale" : ""}">${info.when}</b>`;
  const dlg = $("#lastImportDlg");
  dlg.classList.toggle("hidden", !info);
  if (info) dlg.textContent = `(última importación ${info.when})`;
}

// Etiquetas y autores: se ven los primeros; el resto se despliega al pulsar «Ver las N…», sin pedir nada nuevo.
const facetsOpen = { tags: false, authors: false };
const shownFacet = (key, list) => facetsOpen[key] ? list : list.slice(0, FACET_MAX[key]);
const moreFacet = (key, total, text) => total > FACET_MAX[key]
  ? `<button class="nav-row sub more-rows" data-more="${key}">${facetsOpen[key] ? "Ver menos" : text}</button>` : "";
const miniAvatar = (a) => `<span class="mini" style="--h:${hue(a.handle)}">${esc((a.name || a.handle || "?")[0].toUpperCase())}${a.avatar ? `<img src="${esc(pic(a.avatar))}" alt="" onerror="this.remove()">` : ""}</span>`;

function renderFacets() {
  const s = state.stats;
  $("#tagList").innerHTML = s.tags.length
    ? shownFacet("tags", s.tags).map((t) => `<button class="nav-row sub ${state.tag === t.tag ? "active" : ""}" data-tag="${esc(t.tag)}">${icon("hash")}<span class="label">${esc(t.tag)}</span><span class="n">${t.n}</span></button>`).join("")
      + moreFacet("tags", s.tags.length, `Ver las ${s.tags.length} etiquetas`)
    : `<p class="hint">Añade etiquetas desde el lector</p>`;
  $("#authorList").innerHTML = shownFacet("authors", s.authors).map((a) => `<button class="nav-row sub ${state.author === a.handle ? "active" : ""}" data-author="${esc(a.handle)}">${miniAvatar(a)}<span class="label">${esc(a.name || "@" + a.handle)}</span><span class="n">${a.n}</span></button>`).join("")
    + moreFacet("authors", s.authors.length, `Ver los ${s.authors.length} autores`);
}

const refresh = () => Promise.all([load(), loadStats()]);

// ------------------------------------------------------------------ tarjetas

function avatar(it) {
  return it.author_avatar
    ? `<img class="avatar" src="${esc(pic(it.author_avatar))}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'avatar',textContent:'${esc((it.author_name || it.author_handle || "?")[0].toUpperCase())}'}))">`
    : `<div class="avatar">${esc((it.author_name || it.author_handle || "?")[0].toUpperCase())}</div>`;
}

// Tuit citado, en pequeño; al pulsarlo se abre como elemento propio.
function quoteBlock(q, compact = false) {
  if (!q) return "";
  if (compact) {
    const kind = q.article_status === "ok" ? " · Artículo de X" : "";
    const title = q.article_status === "ok" && q.article_title ? `<div class="q-title">${esc(q.article_title)}</div>` : "";
    const thumb = q.article_image || (q.media || [])[0];
    return `<div class="quote card-quote" data-open="${esc(q.id)}" title="Abrir el tuit citado">
      ${thumb ? `<img class="q-thumb" src="${esc(pic(thumb))}" alt="" loading="lazy" onerror="this.remove()">` : ""}
      <div class="who">Cita a ${q.author_handle ? `@${esc(q.author_handle)}` : "un tuit"}${kind}</div>${title}<div class="text">${esc(q.tweet_text)}</div></div>`;
  }
  const who = q.author_handle ? `${esc(q.author_name || "")} <span>@${esc(q.author_handle)}</span>` : "<span>Tuit citado</span>";
  const title = q.article_status === "ok" && q.article_title ? `<div class="q-title">📰 ${esc(q.article_title)}</div>` : "";
  const thumb = q.article_image || (q.media || [])[0];
  return `<div class="quote" data-open="${esc(q.id)}" title="Abrir el tuit citado">
    ${thumb ? `<img class="q-thumb" src="${esc(pic(thumb))}" alt="" loading="lazy" onerror="this.remove()">` : ""}
    <div class="who">${icon("quote")} ${who}</div>${title}<div class="text">${esc(q.tweet_text)}</div></div>`;
}

// X manda el texto de los tuits con &amp;, &lt; y &gt; ya escapados.
// Algunas exportaciones parten la dirección tras «https://» en otra línea: se vuelve a unir.
const unX = (s) => String(s ?? "").replace(/&(amp|lt|gt);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">" }[e]))
  .replace(/(https?:\/\/)\s*\n\s*/g, "$1");

function linkify(text) {
  return esc(unX(text)).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${u.replace(/^https?:\/\//, "").slice(0, 40)}${u.length > 48 ? "…" : ""}</a>`);
}

// Enlaces del tuit que no se ven ya en su texto (en importaciones antiguas el texto no siempre los trae).
// No se descargan: son sólo enlaces a la web.
const bareUrl = (u) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
function linkList(it) {
  const text = unX(it.tweet_text).toLowerCase().replace(/https?:\/\/(www\.)?/g, "");
  const links = [...new Set(it.urls || [])].filter((u) => safeUrl(u) && !isXDomain(bareUrl(u).split(/[/?#]/)[0].toLowerCase())
    && !text.includes(bareUrl(u).toLowerCase()));
  return links.length ? `<div class="links">${links.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"
    onclick="event.stopPropagation()">${icon("link")}<span>${esc(bareUrl(u).slice(0, 60))}${bareUrl(u).length > 60 ? "…" : ""}</span></a>`).join("")}</div>` : "";
}

// ------------------------------------------------------------------ Markdown del lector
// Los artículos se guardan en Markdown (los antiguos, en texto plano: cada línea es un párrafo).
// Se escapa todo el HTML y sólo se generan las etiquetas de abajo, con enlaces e imágenes http(s).

const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : null);

function mdInline(text) {
  const out = [];
  let rest = text;
  // Imágenes y enlaces primero, para que sus URLs no pasen por las demás reglas.
  const re = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0, m;
  const fmt = (t) => esc(t)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>")
    .replace(/~~([^~]+?)~~/g, "<del>$1</del>")
    .replace(/\*([^*\s](?:[^*]*?[^*\s])?)\*/g, "<em>$1</em>")
    .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, (_, sp, u) => `${sp}<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\//, "").slice(0, 60)}</a>`);
  while ((m = re.exec(rest))) {
    out.push(fmt(rest.slice(last, m.index)));
    if (m[2] !== undefined) {
      const u = safeUrl(m[2]);
      out.push(u ? `<img src="${esc(pic(u))}" alt="${esc(m[1])}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "");
    } else {
      const u = safeUrl(m[4]);
      out.push(u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${fmt(m[3])}</a>` : fmt(m[3]));
    }
    last = re.lastIndex;
  }
  out.push(fmt(rest.slice(last)));
  return out.join("");
}

function renderMarkdown(src, title = "") {
  const lines = String(src || "").replace(/\r/g, "").split("\n");
  const html = [];
  let list = null, quote = [], table = [];
  const flush = () => {
    if (list) { html.push(`<${list.tag}>${list.items.map((i) => `<li>${mdInline(i)}</li>`).join("")}</${list.tag}>`); list = null; }
    if (quote.length) { html.push(`<blockquote>${quote.map((q) => `<p>${mdInline(q)}</p>`).join("")}</blockquote>`); quote = []; }
    if (table.length) {
      const rows = table.filter((r) => !/^\|?\s*:?-{2,}/.test(r)).map((r) => r.replace(/^\||\|$/g, "").split("|"));
      html.push(`<div class="table-wrap"><table>${rows.map((cells, i) => `<tr>${cells.map((c) => `<${i ? "td" : "th"}>${mdInline(c.trim())}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table></div>`);
      table = [];
    }
  };
  let first = true;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { flush(); continue; }
    if (t.startsWith("```")) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i]);
      html.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
      continue;
    }
    let m;
    if ((m = t.match(/^(#{1,6})\s+(.*)$/))) {
      flush();
      // El primer título suele repetir el del artículo, que ya está arriba.
      if (first && m[2].replace(/[*_]/g, "").trim() === title.trim()) { first = false; continue; }
      const level = Math.min(4, Math.max(2, m[1].length + 1));
      html.push(`<h${level}>${mdInline(m[2])}</h${level}>`);
    } else if ((m = t.match(/^[-*+]\s+(.*)$/)) || (m = t.match(/^\d+[.)]\s+(.*)$/))) {
      const tag = /^\d/.test(t) ? "ol" : "ul";
      if (quote.length || table.length || (list && list.tag !== tag)) flush();
      list = list || { tag, items: [] };
      list.items.push(m[1]);
    } else if (t.startsWith(">")) {
      if (list || table.length) flush();
      quote.push(t.replace(/^>\s?/, ""));
    } else if (t.startsWith("|") && t.endsWith("|")) {
      if (list || quote.length) flush();
      table.push(t);
    } else if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      flush();
      html.push("<hr>");
    } else if (/^!\[[^\]]*\]\([^)\s]+\)$/.test(t)) {
      flush();
      html.push(`<figure>${mdInline(t)}${t.match(/^!\[([^\]]+)\]/) ? `<figcaption>${esc(t.match(/^!\[([^\]]+)\]/)[1])}</figcaption>` : ""}</figure>`);
    } else {
      flush();
      if (first && t === title.trim()) { first = false; continue; }
      // Párrafo que arranca en negrita («**Use the latest models.** Everything…»): la negrita hace de ladillo.
      html.push(`<p${t.startsWith("**") ? ' class="lede"' : ""}>${mdInline(t)}</p>`);
    }
    first = false;
  }
  flush();
  return html.join("");
}

function threadBlock(it) {
  if (!it.thread?.length) return "";
  return `<div class="o-thread"><h4>Hilo · ${it.thread.length} tuits</h4><ol class="thread">${it.thread.map((t) => `
    <li class="${t.id === it.id ? "current" : ""}">
      <div class="text">${linkify(t.text)}</div>
      ${t.media?.length ? `<div class="media-row">${t.media.map((m) => mediaItem(m, statusUrl(it.author_handle, t.id))).join("")}</div>` : ""}
    </li>`).join("")}</ol></div>`;
}

// Un medio del tuit. Los vídeos y GIF no se guardan: se ve su miniatura con un «play» que abre el tuit en X.
function mediaItem(url, href) {
  const kind = mediaKind(url);
  const img = `<img src="${esc(pic(url))}" alt="" loading="lazy" onerror="this.remove()">`;
  if (kind === "photo" || !href) return img;
  const label = kind === "gif" ? "GIF" : "Vídeo";
  return `<a class="vid" href="${esc(href)}" target="_blank" rel="noopener" onclick="event.stopPropagation()"
    title="Ver el ${label.toLowerCase()} en X" aria-label="Ver el ${label.toLowerCase()} en X">${img}
    <span class="vid-play">${icon("play")}</span><span class="vid-tag">${label} · ver en X</span></a>`;
}

const mediaBig = (media, href) => media?.length
  ? `<div class="media-row big">${media.map((m) => mediaItem(m, href)).join("")}</div>` : "";

// Texto de un tuit en párrafos. En los tuits de un hilo se quita la numeración («3/») y,
// si la primera línea es corta y va sola, pasa a subtítulo («Auto mode = no more permission prompts»).
function tweetProse(text, inThread = false) {
  let body = String(text || "").trim();
  if (inThread) body = body.replace(/^\d{1,2}\s*[/.)]\s*(?=\S)/, "");
  const [first, ...rest] = body.split(/\n\s*\n/);
  const head = inThread && rest.length && first.length <= 90 && !first.includes("\n") && !/https?:\/\//.test(first) ? first : null;
  return (head ? `<h3>${linkify(head)}</h3>` : "") +
    (head ? rest : [first, ...rest]).filter((p) => p.trim()).map((p) => `<p>${linkify(p.trim())}</p>`).join("");
}

// Hilo como texto continuo: el primer tuit de entradilla y el resto numerados en el margen.
function threadFlow(it) {
  const [lead, ...rest] = it.thread;
  const n = it.thread.length;
  return `<div class="lead">${tweetProse(lead.text)}</div>${mediaBig(lead.media, statusUrl(it.author_handle, lead.id))}
    <ol class="thread-flow">${rest.map((t, i) => `<li><span class="num">${i + 2}/${n}</span>
      <div class="prose">${tweetProse(t.text, true)}${mediaBig(t.media, statusUrl(it.author_handle, t.id))}</div></li>`).join("")}</ol>`;
}

// Autor en la línea superior de la tarjeta: avatar pequeño y @usuario; al pulsarlo filtra por autor.
function byline(it) {
  if (!it.author_handle) return "";
  const av = it.author_avatar
    ? `<img class="av" src="${esc(pic(it.author_avatar))}" alt="" loading="lazy" onerror="this.remove()">`
    : `<i class="av">${esc((it.author_name || it.author_handle)[0].toUpperCase())}</i>`;
  return `<span class="by" data-author="${esc(it.author_handle)}" title="Filtrar por @${esc(it.author_handle)}">${av}<span class="h">@${esc(it.author_handle)}</span></span>`;
}

// Título y extracto de la portada: los de GitHub («GitHub - autor/repo: descripción») quedan en autor/repo.
function cardTitle(it) {
  const title = cleanTitle(it.article_title, it.article_site);
  const gh = title.match(/^GitHub - ([^:]+?):\s*(.*)$/);
  if (!gh) return { title, excerpt: it.article_excerpt || "" };
  return { title: gh[1], excerpt: it.article_excerpt || gh[2] };
}

// Dónde sale el elemento: en X (icono y texto propios) o en otra web (favicon y nombre del sitio).
const fromXOf = (it) => it.article_status === "ok"
  ? isXDomain(it.domain) || /^(x|twitter)$/i.test(it.article_site || "")
  : !it.article_url;

function origin(it, fromX) {
  if (!fromX) return `<img src="${favicon(it.domain)}" alt=""><span class="site-name">${esc(it.article_site || it.domain)}</span>`;
  const label = it.article_status === "ok" ? "Artículo de X" : it.thread_count ? `Hilo de ${it.thread_count}` : "Tuit";
  return `<button class="src-x" data-act="tweet" title="Abrir en X" aria-label="Abrir en X">${icon("x")}</button><span class="site-name">${label}</span>`;
}

// Portada: la imagen del artículo, o un color de reserva con la inicial del sitio si no hay imagen o falla.
function cover(it, src = it.article_image) {
  const img = src ? `<img src="${esc(pic(src))}" alt="" loading="lazy" onerror="this.remove()">` : "";
  return `<div class="cover" style="--h:${hue(it.domain || it.id)}">${img}<span>${esc((it.article_site || it.domain || it.author_name || it.author_handle || "?")[0].toUpperCase())}</span></div>`;
}

// Marca de vídeo/GIF sobre una miniatura que no es enlace (tarjetas y lista).
const mediaBadge = (url) => {
  const kind = mediaKind(url);
  return kind === "photo" ? "" : `<span class="vid-badge">${kind === "gif" ? "GIF" : icon("play")}</span>`;
};

const whenOf = (it) => {
  if (it.article_status !== "ok") return fmtDate(tweetDate(it.id));
  const mins = readMins(it.article_words);
  return mins ? `${mins} min` : "";
};

// Acciones de la tarjeta: flotan sobre la portada al pasar el ratón, y en el móvil van al pie.
function acts(it) {
  return `<div class="acts">
    <button class="act fav ${it.favorite ? "on" : ""}" data-act="favorite" title="Favorito (f)" aria-label="Favorito">${icon("star")}</button>
    <button class="act read ${it.is_read ? "on" : ""}" data-act="is_read" title="Leído (r)" aria-label="Leído">${icon("check")}</button>
  </div>`;
}

// Lista: un solo botón de tres puntos que despliega las acciones. El enlace a X ya va en el origen.
function rowMenu(it) {
  return `<div class="more-wrap">
    <button class="act menu-btn" data-menu title="Más acciones" aria-label="Más acciones" aria-haspopup="true">${icon("dots")}</button>
    <div class="menu" role="menu">
      <button role="menuitem" data-act="favorite">${icon("star")}${it.favorite ? "Quitar de favoritos" : "Añadir a favoritos"}</button>
      <button role="menuitem" data-act="is_read">${icon("check")}${it.is_read ? "Marcar como no leído" : "Marcar como leído"}</button>
    </div></div>`;
}

// Vista de tarjetas: artículos con portada; tuits con el texto y, si tienen, la primera imagen debajo.
function cardTile(it, i) {
  const hasArticle = it.article_status === "ok";
  const fromX = fromXOf(it);
  const { title, excerpt } = cardTitle(it);
  const when = whenOf(it);
  const body = hasArticle
    ? `<div class="site">${origin(it, fromX)}${when ? `<span class="dot">·</span>${when}` : ""}${byline(it)}</div>
      <h2>${esc(title)}</h2>
      ${excerpt ? `<p class="excerpt">${esc(excerpt)}</p>` : ""}`
    : `<div class="tweet-head">${avatar(it)}<div class="who" ${it.author_handle ? `data-author="${esc(it.author_handle)}"` : ""}>
        <b>${esc(it.author_name || it.author_handle || "")}</b>
        <span>${[it.author_handle && `@${esc(it.author_handle)}`, when, it.thread_count && `Hilo de ${it.thread_count}`].filter(Boolean).join(" · ")}</span></div></div>
      <p class="tweet-text">${linkify(it.tweet_text)}</p>
      ${linkList(it)}
      ${it.media[0] ? `<div class="tw-media ${mediaKind(it.media[0])}">
        <img loading="lazy" src="${esc(pic(it.media[0]))}" alt="" onerror="this.remove()">${mediaBadge(it.media[0])}</div>` : ""}`;
  return `<article class="card tile ${hasArticle ? "" : "tw"} ${it.is_read ? "read" : ""} ${i === state.focus ? "focused" : ""}" data-i="${i}">
    ${hasArticle ? cover(it) : ""}
    <div class="body">
      ${body}
      ${quoteBlock(it.quoted, true)}
      <div class="meta">
        ${it.tags.slice(0, 3).map((t) => `<span class="chip" data-tag="${esc(t)}">${esc(t)}</span>`).join("")}
        ${it.note ? `<span class="note" title="${esc(it.note)}">Nota: ${esc(it.note)}</span>` : ""}
        ${it.favorite ? icon("star") : ""}
      </div>
      ${acts(it)}
    </div></article>`;
}

// Vista de lista: una fila por elemento, con miniatura, origen, título y una línea de apoyo.
function cardRow(it, i) {
  const hasArticle = it.article_status === "ok";
  const fromX = fromXOf(it);
  const { title, excerpt } = cardTitle(it);
  const when = whenOf(it);
  const q = it.quoted;
  const sub = hasArticle ? esc(excerpt)
    : q ? `${icon("quote")} ${q.author_handle ? esc(`@${q.author_handle}: `) : ""}${esc(q.tweet_text)}` : "";
  return `<article class="card row ${hasArticle ? "" : "tw"} ${it.is_read ? "read" : ""} ${i === state.focus ? "focused" : ""}" data-i="${i}">
    <div class="thumb">${hasArticle ? cover(it) : cover(it, it.media[0] || it.author_avatar) + (it.media[0] ? mediaBadge(it.media[0]) : "")}</div>
    <div class="mid">
      <div class="site">${origin(it, fromX)}${when ? `<span class="dot">·</span>${when}` : ""}${byline(it)}</div>
      <div class="ttl">${esc(hasArticle ? title : unX(it.tweet_text))}</div>
      ${sub ? `<div class="sub">${sub}</div>` : ""}
    </div>
    ${rowMenu(it)}
  </article>`;
}

function card(it, i) {
  return state.layout === "list" ? cardRow(it, i) : cardTile(it, i);
}

// Las tarjetas se reparten en columnas con JS: cada una va a la más corta, así
// ninguna empieza a mitad de otra y no hay huecos. Las columnas CSS se cortaban en Safari.
const CARD_MIN = 300, GRID_GAP = 18;
let cardNodes = [];
let gridCols = 0;

function placeCards(force) {
  const grid = $("#grid");
  if (state.layout === "list") {
    gridCols = 0;
    grid.replaceChildren(...cardNodes);
    return;
  }
  // Como mucho tres columnas: en escritorio cuatro se ven demasiado estrechas.
  const cols = Math.min(3, Math.max(1, Math.floor((grid.clientWidth + GRID_GAP) / (CARD_MIN + GRID_GAP))));
  if (cols === gridCols && !force) return;
  gridCols = cols;
  const columns = Array.from({ length: cols }, () => Object.assign(document.createElement("div"), { className: "col" }));
  grid.replaceChildren(...columns);
  const heights = columns.map(() => 0);
  for (const node of cardNodes) {
    const i = heights.indexOf(Math.min(...heights));
    columns[i].append(node);
    heights[i] = columns[i].offsetHeight;
  }
}

window.addEventListener("resize", () => placeCards());

function renderGrid() {
  applyMode();
  $("#grid").classList.toggle("list", state.layout === "list");
  document.querySelectorAll("[data-layout]").forEach((b) => {
    const on = b.dataset.layout === state.layout;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
  $("#grid").innerHTML = state.items.map(card).join("");
  cardNodes = [...$("#grid").children];
  placeCards(true);
  const filters = [
    state.q && ["q", `🔎 “${state.q}”`], state.tag && ["tag", `#${state.tag}`],
    state.author && ["author", `@${state.author}`],
  ].filter(Boolean);
  $("#activeFilters").innerHTML = filters.map(([k, l]) => `<button class="chip active" data-clear="${k}">${esc(l)}<span class="x">✕</span></button>`).join("");
  const words = state.stats?.words_unread;
  $("#summary").textContent = `${state.total} elemento${state.total === 1 ? "" : "s"}` +
    (state.view === "unread" && words ? ` · unas ${Math.round(words / 230 / 60)} h de lectura pendiente` : "");
  $("#moreBtn").classList.toggle("hidden", state.items.length >= state.total);
}

async function patch(it, data) {
  const updated = await api(`/api/items/${it.id}`, { method: "PATCH", body: JSON.stringify(data) });
  Object.assign(it, updated);
  return updated;
}

// ------------------------------------------------------------------ lector

// Los títulos de las webs suelen acabar en « / Nombre del sitio», que ya sale encima.
function cleanTitle(title, site) {
  const t = String(title || "");
  const sep = site && [" / ", " | ", " - ", " — ", " – "].find((x) => t.endsWith(x + site));
  return sep ? t.slice(0, -(sep.length + site.length)) : t;
}

// Quita del principio del texto lo que ya está arriba: la sección («Engineering»), el título y la entradilla.
function trimLead(md, ...seen) {
  const norm = (x) => plainMd(x).replace(/[*_#]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const known = seen.filter(Boolean).map(norm);
  const lines = String(md || "").split("\n");
  let cut = 0;
  for (let i = 0, n = 0; i < lines.length && n < 4; i++) {
    const t = norm(lines[i]);
    if (!t) continue;
    n++;
    if (known.includes(t)) cut = i + 1;
    else if (t.length >= 40) break;
  }
  return lines.slice(cut).join("\n");
}

async function openItem(it) {
  const full = await api(`/api/items/${it.id}`);
  const d = $("#drawer");
  // Al volver a pintar el mismo elemento (favorito, etiqueta…) no se pierde por dónde ibas leyendo.
  const same = state.open?.id === full.id && d.classList.contains("open");
  const keep = same ? [$(".content", d).scrollTop, $(".side", d).scrollTop] : [0, 0];
  state.open = full;
  const mins = readMins(full.article_words);
  const title = cleanTitle(full.article_title, full.article_site);
  const paras = renderMarkdown(trimLead(full.article_text, full.article_title, title, full.article_excerpt), title);
  const isArticle = full.article_status === "ok";
  const fromX = isXDomain(full.domain) || /^(x|twitter)$/i.test(full.article_site || "");
  const threadMins = readMins((full.thread || []).reduce((n, t) => n + t.text.split(/\s+/).length, 0));
  const sources = full.sources.map((x) => SOURCE_LABEL[x] || x).join(" + ");
  const ext = (href, label) => `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener">${label} ${icon("external")}</a>`;
  const abtn = (k, on, ic, label, onLabel, title) =>
    `<button class="btn act-${k} ${on ? "on" : ""}" data-d="${k}" title="${title}" aria-pressed="${!!on}">${icon(ic)}<span>${on ? onLabel : label}</span></button>`;
  // La entradilla sólo si no es el principio del propio texto (en los Artículos de X lo es).
  const flat = (s) => plainMd(s).replace(/\s+/g, " ").trim();
  const dek = full.article_excerpt && !flat(full.article_text).slice(0, 400).includes(flat(full.article_excerpt).slice(0, 50)) ? full.article_excerpt : "";
  const verEnX = full.tweet_url ? `<a class="btn" href="${esc(full.tweet_url)}" target="_blank" rel="noopener" title="Abrir en X">${icon("external")}<span>Ver en X</span></a>` : "";
  const keepQuoted = full.quoted && !full.archived ? `<button class="btn wide" data-d="keep-quoted"
    title="Pasa favorito, notas y etiquetas al citado y archiva este tuit">${icon("quote")}<span>Quedarme sólo con el citado</span></button>` : "";
  const who = `<b>${esc(full.author_name || (full.author_handle ? "@" + full.author_handle : "Tuit"))}</b>`;
  const handle = full.author_handle ? `<button class="link" data-author="${esc(full.author_handle)}" title="Filtrar por @${esc(full.author_handle)}">@${esc(full.author_handle)}</button> · ` : "";
  const saved = full.imported_at ? fmtDate(new Date(full.imported_at.replace(" ", "T") + "Z")) : "";

  d.innerHTML = `
    <div class="content" tabindex="-1">
      <button class="tbtn icon m-close" data-d="close" title="Cerrar (Esc)" aria-label="Cerrar">${icon("close")}</button>
      ${isArticle && full.article_image ? `<img class="hero" src="${esc(pic(full.article_image))}" alt="" onerror="this.remove()">` : ""}
      <article class="page">
      ${isArticle ? `
        <p class="kicker">${fromX ? icon("x") : `<img src="${favicon(full.domain)}" alt="" onerror="this.remove()">`}<b>${esc(fromX ? "Artículo de X" : full.article_site || full.domain)}</b>${mins ? `<span>·</span><span>${mins} min de lectura</span>` : ""}</p>
        <h1>${esc(title)}</h1>
        ${dek ? `<p class="dek">${esc(dek)}</p>` : ""}
        <div class="meta">${[full.article_author, full.article_date && fmtDate(new Date(full.article_date))]
          .filter(Boolean).map((s) => `<span>${esc(s)}</span>`).join(`<span class="dot">·</span>`)}
          ${full.article_url && !fromX ? ext(full.article_url, "Leer en la web") : ""}</div>` : `
        <p class="kicker">${icon("x")}<b>${full.thread?.length ? `Hilo · ${full.thread.length} tuits` : "Tuit"}</b>${threadMins ? `<span>·</span><span>${threadMins} min</span>` : ""}</p>
        <div class="author">
          ${avatar(full)}
          <div class="a-who">${who}<span>${handle}${esc(fmtDate(tweetDate(full.id)))}</span></div>
        </div>
        ${full.thread?.length ? threadFlow(full) : `<div class="lead ${full.tweet_text.length > 280 ? "long" : ""}">${tweetProse(full.tweet_text)}</div>${linkList(full)}${mediaBig(full.media, full.tweet_url)}`}
        ${quoteBlock(full.quoted)}`}
      ${paras ? `<div class="article">${paras}</div>` : ""}
      ${full.quoted_by?.length ? `<div class="cited"><h4>Citado por</h4>${full.quoted_by.map((q) => quoteBlock(q)).join("")}</div>` : ""}
      </article>
    </div>

    <aside class="side">
      <div class="side-head">
        <span>${saved ? `Guardado el ${esc(saved)}` : esc(sources)}</span>
        <button class="tbtn icon" data-d="close" title="Cerrar (Esc)" aria-label="Cerrar">${icon("close")}</button>
      </div>
      <div class="side-body">
        <div class="acts">
          ${abtn("favorite", full.favorite, "star", "Favorito", "En favoritos", "Favorito (f)")}
          ${abtn("is_read", full.is_read, "check", "Marcar leído", "Leído", full.is_read ? "Marcar como no leído (r)" : "Marcar leído (r)")}
          ${abtn("archived", full.archived, "archive", "Archivar", "Archivado", full.archived ? "Desarchivar (e)" : "Archivar (e)")}
          ${verEnX}
          ${keepQuoted}
          <button class="btn wide danger" data-d="delete">${icon("trash")}<span>Eliminar de la estantería</span></button>
        </div>

        ${isArticle ? `<section>
          <h3>El tuit</h3>
          <div class="origin">
            <div class="o-who">${avatar(full)}<div class="o-name">${who}<span>${handle}${fmtDate(tweetDate(full.id))}</span></div></div>
            <div class="o-text">${linkify(full.tweet_text)}</div>
            ${full.media.length ? `<div class="media-row">${full.media.map((m) => mediaItem(m, full.tweet_url)).join("")}</div>` : ""}
            ${quoteBlock(full.quoted)}
            ${threadBlock(full)}
          </div>
        </section>` : ""}

        <section>
          <label for="note">Mis notas <span class="save-state" id="saveState"></span></label>
          <textarea id="note" placeholder="¿Por qué lo guardaste? ¿Qué te llevas?">${esc(full.note)}</textarea>
        </section>

        <section>
          <label for="tagInput">Etiquetas</label>
          ${full.tags.length ? `<div class="tags">${full.tags.map((t) => `<span class="tag">${esc(t)}<button data-rm="${esc(t)}" aria-label="Quitar la etiqueta ${esc(t)}">${icon("close")}</button></span>`).join("")}</div>` : ""}
          <input id="tagInput" placeholder="Añadir etiqueta…" list="tagSuggest">
          <datalist id="tagSuggest">${(state.stats?.tags || []).map((t) => `<option value="${esc(t.tag)}">`).join("")}</datalist>
        </section>

      </div>
    </aside>`;
  const wasOpen = d.classList.contains("open");
  d.classList.add("open");
  d.setAttribute("aria-hidden", "false");
  document.documentElement.classList.add("reading");
  $("#scrim").classList.remove("hidden");
  // Una sola entrada en el historial por lectura: «atrás» siempre vuelve a la portada.
  const url = `#/item/${encodeURIComponent(full.id)}`;
  if (history.state?.reader) history.replaceState({ reader: full.id }, "", url);
  else history.pushState({ reader: full.id }, "", url);
  const content = $(".content", d);
  [content.scrollTop, $(".side", d).scrollTop] = keep;
  if (!wasOpen || !same) content.focus({ preventScroll: true });
  trackReading(full, d, !same);

  let t;
  $("#note").addEventListener("input", (e) => {
    $("#saveState").textContent = "guardando…";
    clearTimeout(t);
    t = setTimeout(async () => { await patch(full, { note: e.target.value }); syncItem(full); $("#saveState").textContent = "guardado ✓"; }, 600);
  });
  $("#tagInput").addEventListener("keydown", async (e) => {
    if (e.key === "Enter" && e.target.value.trim()) {
      await patch(full, { tags: [...full.tags, e.target.value.trim()] });
      syncItem(full); await openItem(full); loadStats();
      $("#tagInput").focus();
    }
  });
}

function hideDrawer() {
  const d = $("#drawer");
  const was = d.classList.contains("open");
  d.classList.remove("open");
  d.setAttribute("aria-hidden", "true");
  document.documentElement.classList.remove("reading");
  $("#scrim").classList.add("hidden");
  state.open = null;
  // lo leído mientras tanto ya cuenta en «Seguir leyendo» y en la cola
  if (was && state.view === "home") renderHome();
}

// Cerrar es «ir atrás»: así la X, Esc y el gesto del móvil dejan el historial igual.
function closeDrawer() {
  if (history.state?.reader) history.back();
  else hideDrawer();
}

// Atrás/adelante del navegador: el historial manda sobre el lector.
addEventListener("popstate", () => {
  const id = history.state?.reader;
  if (!id && state.open) hideDrawer();
  else if (id && state.open?.id !== id) openReader(id);
});

async function openReader(id) {
  try { await openItem({ id }); }
  catch {
    toast("Ese elemento ya no está en tu estantería");
    if (history.state?.reader) history.replaceState(null, "", location.pathname + location.search);
    hideDrawer();
  }
}

function syncItem(full) {
  const i = state.items.findIndex((x) => x.id === full.id);
  if (i < 0) return;
  state.items[i] = { ...state.items[i], ...full, article_text: undefined, thread: undefined };
  const el = $(`.card[data-i="${i}"]`);
  if (el) el.outerHTML = card(state.items[i], i);
}

// ------------------------------------------------------------------ importación

function openImport() {
  $("#importResult").textContent = "";
  $("#showNewBtn").classList.add("hidden");
  $("#addError").classList.add("hidden");
  $("#importDlg").showModal();
  // En escritorio el foco va al campo; en el móvil no, para que no salte el teclado.
  if (matchMedia("(pointer: fine)").matches) $("#addUrl").focus();
}
window.openImport = openImport;

// Pegar el enlace de un tuit: el Worker lo trae con su hilo, su cita y el texto de sus Artículos.
async function addLink(e) {
  e.preventDefault();
  const input = $("#addUrl"), btn = $("#addBtn"), error = $("#addError");
  btn.disabled = true; btn.textContent = "Añadiendo…";
  error.classList.add("hidden");
  try {
    const r = await api("/api/add", { method: "POST", body: JSON.stringify({ url: input.value.trim() }) });
    input.value = "";
    $("#importDlg").close();
    await refresh();
    openItem({ id: r.id });
    toast(r.added ? "Añadido" : "Ya lo tenías");
  } catch (err) {
    error.textContent = err.message;
    error.classList.remove("hidden");
  } finally {
    btn.disabled = false; btn.textContent = "Añadir";
  }
}

const CHUNK = 500;

// Sube una lista ya leída en trozos (la misma ruta sirve para un fichero y para la pestaña de X).
async function importParsed(items, onProgress = () => {}) {
  const total = { found: items.length, added: 0, updated: 0 };
  for (let i = 0; i < items.length; i += CHUNK) {
    onProgress(Math.min(i + CHUNK, items.length), items.length);
    const r = await api("/api/import", { method: "POST", body: JSON.stringify({ items: items.slice(i, i + CHUNK) }) });
    total.added += r.added; total.updated += r.updated;
  }
  return total;
}

async function uploadFiles(files) {
  const out = [];
  let added = 0;
  const show = (extra = "") => { $("#importResult").innerHTML = out.join("<br>") + (extra ? `<br>${extra}` : ""); };
  for (const f of files) {
    try {
      show(`⏳ Leyendo <b>${esc(f.name)}</b>…`);
      const items = await parseFile(f, (msg) => show(`⏳ ${esc(msg)}`));
      const total = await importParsed(items, (n, all) => show(`⏳ Subiendo <b>${esc(f.name)}</b>: ${n}/${all}`));
      added += total.added;
      out.push(`✅ <b>${esc(f.name)}</b>: ${total.found} encontrados, ${total.added} nuevos, ${total.updated} actualizados`);
    } catch (e) {
      out.push(`❌ <b>${esc(f.name)}</b>: ${esc(e.message)}`);
    }
    show();
  }
  await refresh();
  // «Ver los N nuevos»: los recién importados quedan arriba en «Guardados recientes»
  if (added) {
    $("#showNewBtn").textContent = `Ver los ${added} nuevos`;
    $("#showNewBtn").classList.remove("hidden");
  }
}

// Cierra el diálogo y enseña lo recién importado: sin filtros ni búsqueda, orden «Guardados recientes».
function showNew() {
  $("#importDlg").close();
  Object.assign(state, { view: "home", q: "", tag: "", author: "", sort: "saved" });
  $("#q").value = "";
  $("#sort").value = "saved";
  refresh();
}

// ------------------------------------------------------------------ recibir de X (export_x.js)

// El script pasa los tuits en el enlace (#/importar=…), comprimidos. Se quita del enlace en seguida.
function takeIncoming() {
  const m = location.hash.match(/^#\/importar=(.+)$/);
  if (!m) return null;
  history.replaceState(null, "", location.pathname + location.search);
  return m[1];
}

async function gunzipB64url(packed) {
  const bin = atob(packed.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

// Si la clave coincide con la de «Copiar script» se importa sin preguntar; si no, Javier confirma.
async function receiveFromX(packed, trusted = false) {
  const out = $("#importResult");
  $("#importDlg").showModal();
  $("#showNewBtn").classList.add("hidden");
  $("#receiveBtn").classList.add("hidden");
  let payload;
  try { payload = JSON.parse(await gunzipB64url(packed)); }
  catch {
    out.innerHTML = "❌ No he podido leer lo que llegó de X. Vuelve a lanzar el script.";
    return;
  }
  const mine = payload.key && payload.key === localStorage.getItem("tweetshelf-import-key");
  if (trusted || mine) return importReceived(payload, packed);
  out.innerHTML = `Han llegado ${(payload.items || []).length} tuits de X.`;
  const btn = $("#receiveBtn");
  btn.classList.remove("hidden");
  btn.onclick = () => importReceived(payload, packed);
}

// Completa en tandas de 8 (Worker: /api/complete) con 500 ms entre tandas; devuelve lo hecho y lo que falló.
async function completeAll(list, onProgress) {
  const done = [], failed = [];
  for (let i = 0; i < list.length; i += 8) {
    const batch = list.slice(i, i + 8);
    try {
      const r = await api("/api/complete", { method: "POST", body: JSON.stringify({ items: batch }) });
      done.push(...r.done); failed.push(...r.failed);
    } catch {
      failed.push(...batch.map((b) => b.id));
    }
    onProgress(Math.min(i + 8, list.length), list.length);
    if (i + 8 < list.length) await new Promise((res) => setTimeout(res, 500));
  }
  return { done, failed };
}

async function importReceived(payload, packed) {
  const out = $("#importResult");
  sessionStorage.setItem("tweetshelf-import", packed);
  $("#receiveBtn").classList.add("hidden");
  try {
    const items = (payload.items || []).map((d) => normalizeGeneric(d, payload.source || "bookmark")).filter(Boolean);
    const toComplete = items.filter((it) => it.complete).map((it) => ({ id: it.id, source: it.source }));
    out.innerHTML = `⏳ Importando ${items.length} tuits de X…`;
    const total = await importParsed(items, (n, all) => { out.innerHTML = `⏳ Importando: ${n}/${all}`; });
    await finishCompletion(toComplete, total);
    localStorage.removeItem("tweetshelf-import-key");
    sessionStorage.removeItem("tweetshelf-import");
    await refresh();
    if (total.added) {
      $("#showNewBtn").textContent = `Ver los ${total.added} nuevos`;
      $("#showNewBtn").classList.remove("hidden");
    }
  } catch (e) {
    // Sin esto el diálogo se queda en el último paso sin decir nada. Se deja reintentar a mano.
    sessionStorage.removeItem("tweetshelf-import");
    out.innerHTML = `❌ No se ha podido importar: ${esc(e.message || "error desconocido")}`;
    const btn = $("#receiveBtn");
    btn.textContent = "Reintentar importación";
    btn.classList.remove("hidden");
    btn.onclick = () => importReceived(payload, packed);
  }
}

// Completa lo pendiente y enseña el resultado; «Reintentar» repite sólo lo que falló.
async function finishCompletion(list, total) {
  const out = $("#importResult");
  const byId = new Map(list.map((b) => [b.id, b]));
  const { done, failed } = await completeAll(list, (n, all) => { out.innerHTML = `⏳ Completando hilos y Artículos: ${n}/${all}`; });
  const retry = failed.map((id) => byId.get(id)).filter(Boolean);
  const retryBtn = $("#retryBtn");
  out.innerHTML = `✅ <b>${total.added} nuevos</b>, ${total.updated} actualizados${done.length ? ` · ${done.length} hilos o textos completados` : ""}`
    + (failed.length ? `<br>${failed.length} no se han podido completar.` : "");
  retryBtn.classList.toggle("hidden", !failed.length);
  retryBtn.onclick = async () => {
    retryBtn.classList.add("hidden");
    await finishCompletion(retry, { added: total.added, updated: total.updated });
  };
}

// ------------------------------------------------------------------ Inicio

// Inicio y la estantería (tarjetas o lista) no se ven a la vez: cambia lo que hay debajo de la barra.
function applyMode() {
  const home = state.view === "home";
  $("#home").classList.toggle("hidden", !home);
  for (const el of document.querySelectorAll("#sort, #layoutSeg, #summary, #grid, #moreBtn, #activeFilters")) el.classList.toggle("hidden", home);
}

async function renderHome() {
  applyMode();
  state.home = await api("/api/home");
  paintHome();
}

// Días de importación que se han desplegado a mano (el segundo va plegado).
const homeOpen = new Set();

function paintHome() {
  const h = state.home, s = state.stats;
  if (state.view !== "home" || !h || !s) return;
  $("#home").innerHTML = homeHtml(h, s);
}

// Otra lectura: un artículo al azar sin leer, distinto del que se enseña.
async function pickAnother() {
  const h = state.home;
  const cur = h?.pick?.id || h?.reading?.id;
  const { items } = await api("/api/items?view=unread&sort=random&limit=3");
  const next = items.find((it) => it.id !== cur) || items[0];
  if (!next) return toast("No te queda nada por leer 🎉");
  state.home = { ...h, reading: null, pick: next };
  paintHome();
}

const shortDay = (iso) => iso ? new Date(iso.replace(" ", "T") + "Z").toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "";
const dayLabel = (day) => {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  if (day === today) return "Hoy";
  if (day === yesterday) return "Ayer";
  return `Importación del ${new Date(day + "T12:00:00Z").toLocaleDateString("es-ES", { day: "numeric", month: "short" })}`;
};

function homeHtml(h, s) {
  const hours = Math.round(s.words_unread / 230 / 60);
  const cur = h.reading || h.pick;
  return `
    ${cur ? readingBlock(cur, !!h.reading) : ""}
    <div class="home-cols">
      <div class="home-last">
        <div class="home-h"><h2>Lo último que guardaste</h2><button class="link-btn" data-view="all" data-sort="saved">Ver todo</button></div>
        ${h.groups.map((g, i) => dayGroup(g, i)).join("") || `<p class="hint">Aún no has guardado nada.</p>`}
      </div>
      <aside class="home-queue">
        <div class="home-h"><h2>Después</h2><small class="muted">cola de lectura</small></div>
        <div class="qstats">
          <div><b>${s.counts.unread}</b><span>por leer</span></div>
          <div><b>${hours ? `${hours} h` : "menos de 1 h"}</b><span>de lectura</span></div>
        </div>
        ${h.queue.map(queueRow).join("")}
        ${s.counts.unread ? `<button class="link-btn" data-view="unread">Ver los ${s.counts.unread}</button>` : ""}
      </aside>
    </div>`;
}

// «Seguir leyendo» (con progreso) o, sin nada a medias, «Para leer ahora» con un artículo al azar.
function readingBlock(it, inProgress) {
  const isArt = it.article_status === "ok";
  const txt = unX(it.tweet_text).replace(/\s+/g, " ").trim();
  const { title, excerpt } = isArt ? cardTitle(it) : { title: txt.slice(0, 120) + (txt.length > 120 ? "…" : ""), excerpt: txt.length > 120 ? txt.slice(120, 520) : "" };
  const pct = inProgress ? it.read_progress : 0;
  const words = it.article_words;
  const left = words ? Math.max(1, Math.round((words * (100 - pct)) / 100 / 230)) : null;
  const img = isArt && it.article_image ? `<img src="${esc(pic(it.article_image))}" alt="" onerror="this.remove()">` : "";
  const kind = isArt ? "Artículo de X" : it.thread_count ? `Hilo de ${it.thread_count}` : "Tuit";
  const initial = (it.article_site || it.domain || it.author_name || it.author_handle || "?")[0].toUpperCase();
  return `<section class="home-read">
    <div class="hr-cover ${img ? "has-img" : "plain"}" data-open="${esc(it.id)}" style="--h:${hue(it.domain || it.id)}">
      ${img || `<span class="hr-initial" aria-hidden="true">${esc(initial)}</span>`}
      <span class="hr-pill">${inProgress ? `Seguir leyendo · ${esc(kind)}` : "Para leer ahora"}</span>
      <h2>${esc(title)}</h2>
    </div>
    <div class="hr-text">
      <div class="hr-who">${avatar(it)}<div class="hr-name"><b>${esc(it.author_name || (it.author_handle ? "@" + it.author_handle : ""))}</b>
        <span>${it.author_handle ? `@${esc(it.author_handle)} · ` : ""}guardado el ${esc(shortDay(it.imported_at))}</span></div></div>
      ${excerpt ? `<p class="hr-ex">${esc(excerpt)}</p>` : ""}
      <div class="hr-foot">
        ${inProgress
          ? `<div class="hr-prog"><span>Vas por el ${pct} %</span>${left ? `<span>quedan ${left} min</span>` : ""}</div>
             <div class="hr-bar"><i style="width:${pct}%"></i></div>`
          : left ? `<div class="hr-prog"><span>${left} min de lectura</span></div>` : ""}
        <div class="hr-btns">
          <button class="btn primary" data-open="${esc(it.id)}">${icon("play")}<span>${inProgress ? "Seguir leyendo" : "Empezar"}</span></button>
          <button class="btn" data-pick title="Otro elemento al azar">${icon("arrows-shuffle")}<span>Otra lectura</span></button>
        </div>
      </div>
    </div>
  </section>`;
}

// Un día de importación: el primero abierto; el segundo, plegado hasta que se pida.
function dayGroup(g, i) {
  const folded = i > 0 && !homeOpen.has(g.day);
  if (folded) {
    return `<div class="day"><div class="day-h"><h3>${dayLabel(g.day)}</h3>
      <div class="day-r"><small class="muted">${g.total} elementos</small><button class="link-btn" data-day-open="${g.day}">Abrir</button></div></div></div>`;
  }
  const more = g.total > g.items.length
    ? `<button class="link-btn day-more" data-view="all" data-sort="saved">Ver los ${g.total - g.items.length} restantes</button>` : "";
  return `<div class="day">
    <div class="day-h"><h3>${dayLabel(g.day)}</h3>${i === 0 ? `<span class="pill-new">${g.total} nuevos</span>` : ""}
      <div class="day-r">${g.unread ? `<small class="muted">sin abrir ${g.unread}</small>` : ""}</div></div>
    <div class="hrows">${g.items.map(homeRow).join("")}</div>
    ${more}
  </div>`;
}

function homeRow(it) {
  const isArt = it.article_status === "ok";
  const title = isArt ? cardTitle(it).title : unX(it.tweet_text).slice(0, 140);
  const who = it.author_name || (it.author_handle ? "@" + it.author_handle : "");
  const meta = [isArt ? "Artículo" : "Tuit", who].filter(Boolean).join(" · ");
  const thumb = cover(it, isArt ? it.article_image : it.media?.[0] || it.author_avatar);
  return `<div class="hrow ${isArt ? "" : "tw"} ${it.is_read ? "read" : ""}" data-open="${esc(it.id)}">
    <div class="thumb">${thumb}</div>
    <div class="hrow-mid"><span class="hrow-t">${esc(title)}</span>
      <span class="hrow-m">${it.is_read ? "" : `<i class="udot"></i>`}<span class="hrow-ty">${esc(meta)}</span></span></div>
    <span class="hrow-when">${esc(whenOf(it))}</span>
  </div>`;
}

function queueRow(it) {
  const isArt = it.article_status === "ok";
  const title = isArt ? cardTitle(it).title : unX(it.tweet_text).slice(0, 100);
  const mins = isArt ? readMins(it.article_words) : null;
  const who = it.author_name || (it.author_handle ? "@" + it.author_handle : "");
  return `<div class="q-row" data-open="${esc(it.id)}">
    <span class="q-t">${esc(title)}</span>
    <span class="q-min">${mins ? `${mins} min` : ""}</span>
    <span class="q-m">${esc([isArt ? "Artículo de X" : "Tuit", who].filter(Boolean).join(" · "))}</span>
  </div>`;
}

// Progreso de lectura: el % del texto que ya has pasado se guarda al subir 5 puntos (como mucho cada 2 s).
// Nunca baja; al llegar al 95 % cuenta como leído. Sólo para artículos y hilos (un tuit suelto no tiene texto largo).
// restore: al abrir, baja hasta donde se dejó.
function trackReading(full, d, restore) {
  const content = $(".content", d);
  const page = $(".page", content);
  if (!page || !(full.article_status === "ok" || full.thread?.length)) return;
  // en el escritorio se desplaza el texto; por debajo de 900 px se desplaza la ficha entera
  const scroller = getComputedStyle(content).overflowY === "visible" ? d : content;
  const pageTop = () => page.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  const pct = () => {
    const h = page.offsetHeight;
    if (!h) return null;
    return Math.min(100, Math.max(0, ((scroller.scrollTop + scroller.clientHeight - pageTop()) / h) * 100));
  };
  let saved = full.read_progress || 0;
  if (restore && saved >= 1 && saved < 95) {
    scroller.scrollTop = pageTop() + (saved / 100) * page.offsetHeight - scroller.clientHeight;
  }
  let sentAt = 0, timer = null;
  const flush = async () => {
    timer = null;
    const p = pct();
    if (p == null) return;
    const target = p >= 95 ? 100 : Math.floor(p);
    if (target === 100 ? saved >= 100 : target < saved + 5) return;
    const before = saved;
    saved = target; sentAt = Date.now();
    try {
      await patch(full, { read_progress: target });
      if (target === 100) {
        toast("✅ Leído");
        if (state.open?.id === full.id) openItem(full);
      }
      syncItem(full); loadStats();
    } catch {
      saved = before; // se volverá a intentar con el siguiente desplazamiento
    }
  };
  scroller.onscroll = () => {
    const p = pct();
    if (p == null) return;
    if (p >= 95 ? saved < 100 : p >= saved + 5) {
      if (!timer) timer = setTimeout(flush, Math.max(0, 2000 - (Date.now() - sentAt)));
    }
  };
}

// ------------------------------------------------------------------ eventos

const closeMenus = () => document.querySelectorAll(".menu.open").forEach((m) => m.classList.remove("open"));

document.addEventListener("click", async (e) => {
  const t = e.target;
  const menuBtn = t.closest("[data-menu]");
  if (!menuBtn && !t.closest(".menu")) closeMenus();
  if (menuBtn) {
    const menu = menuBtn.nextElementSibling;
    const open = !menu.classList.contains("open");
    closeMenus();
    menu.classList.toggle("open", open);
    return;
  }
  const v = t.closest("[data-view]");
  if (v) {
    state.view = v.dataset.view;
    if (v.dataset.sort) { state.sort = v.dataset.sort; $("#sort").value = state.sort; }
    setSheet(false);
    return refresh();
  }
  const more = t.closest("[data-more]");
  if (more) { facetsOpen[more.dataset.more] = !facetsOpen[more.dataset.more]; return renderFacets(); }
  const lay = t.closest("[data-layout]");
  if (lay) return setLayout(lay.dataset.layout);
  const clear = t.closest("[data-clear]");
  if (clear) { state[clear.dataset.clear] = ""; if (clear.dataset.clear === "q") $("#q").value = ""; return refresh(); }
  const tag = t.closest("[data-tag]");
  if (tag) { e.stopPropagation(); setSheet(false); if (state.view === "home") state.view = "all"; state.tag = state.tag === tag.dataset.tag ? "" : tag.dataset.tag; return refresh(); }
  const au = t.closest("[data-author]");
  if (au) { if (state.open) closeDrawer(); setSheet(false); if (state.view === "home") state.view = "all"; state.author = state.author === au.dataset.author ? "" : au.dataset.author; return refresh(); }
  if (t.closest("[data-pick]")) return pickAnother();
  const dayOpen = t.closest("[data-day-open]");
  if (dayOpen) { homeOpen.add(dayOpen.dataset.dayOpen); return paintHome(); }

  const act = t.closest("[data-act]");
  if (act) {
    e.stopPropagation();
    const it = state.items[act.closest(".card").dataset.i];
    if (act.dataset.act === "tweet") return window.open(it.tweet_url, "_blank");
    await patch(it, { [act.dataset.act]: !it[act.dataset.act] });
    syncItem(it); loadStats();
    return;
  }
  const open = t.closest("[data-open]");
  if (open) { e.stopPropagation(); return openItem({ id: open.dataset.open }); }
  const c = t.closest(".card");
  if (c) return openItem(state.items[c.dataset.i]);

  const d = t.closest("[data-d]");
  if (d && state.open) {
    const it = state.open, k = d.dataset.d;
    if (k === "close") return closeDrawer();
    if (k === "delete") {
      if (!confirm("¿Eliminar este elemento de tu estantería?")) return;
      await api(`/api/items/${it.id}`, { method: "DELETE" }); closeDrawer(); return refresh();
    }
    if (k === "keep-quoted") {
      const r = await api(`/api/items/${it.id}/keep-quoted`, { method: "POST" });
      toast("Te quedas con el citado; el original queda archivado");
      refresh();
      return openItem({ id: r.kept });
    }
    await patch(it, { [k]: !it[k] }); syncItem(it); loadStats(); return openItem(it);
  }
  const rm = t.closest("[data-rm]");
  if (rm && state.open) {
    await patch(state.open, { tags: state.open.tags.filter((x) => x !== rm.dataset.rm) });
    syncItem(state.open); openItem(state.open); loadStats();
  }
});

$("#scrim").onclick = closeDrawer;
$("#copyScriptBtn").onclick = async (e) => {
  const [code, known] = await Promise.all([fetch("/export_x.js").then((r) => r.text()), api("/api/known-ids")]);
  // La clave identifica esta copia del script: así Tweetshelf sabe que lo que llega viene de ella.
  const key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem("tweetshelf-import-key", key);
  const filled = code.replace("/*__TWEETSHELF_KNOWN__*/null", JSON.stringify(known))
    .replace("/*__TWEETSHELF_ORIGIN__*/null", JSON.stringify(location.origin))
    .replace("/*__TWEETSHELF_KEY__*/null", JSON.stringify(key));
  try {
    await navigator.clipboard.writeText(filled);
    e.target.textContent = "✅ Copiado, pégalo en la consola de X";
  } catch {
    // sin permiso de portapapeles: se abre el script ya relleno para copiarlo a mano
    window.open(URL.createObjectURL(new Blob([filled], { type: "text/plain" })), "_blank");
  }
};
$("#importBtn").onclick = openImport;
$("#showNewBtn").onclick = showNew;
$("#importBtnTop").onclick = openImport;
$("#importFromX").onclick = openImport;
$("#addForm").onsubmit = addLink;
$("#moreBtn").onclick = () => load(true);
// Móvil: la barra lateral es un panel que entra desde la izquierda, con un velo detrás.
function setSheet(open) {
  $("#sidebar").classList.toggle("open", open);
  $("#menuScrim").classList.toggle("hidden", !open);
  document.documentElement.classList.toggle("menu-open", open);
}
$("#menuBtn").onclick = () => setSheet(!$("#sidebar").classList.contains("open"));
$("#menuClose").onclick = () => setSheet(false);
$("#menuScrim").onclick = () => setSheet(false);
// Tarjetas o lista: sólo se repinta, no se vuelve a pedir nada a la API.
function setLayout(layout) {
  state.layout = layout;
  try { localStorage.setItem("layout", layout); } catch {}
  renderGrid();
}
$("#sort").onchange = (e) => { state.sort = e.target.value; load(); };
const isDark = () => (document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
const paintTheme = () => { $("#themeBtn").innerHTML = icon(isDark() ? "moon" : "sun"); };
$("#themeBtn").onclick = () => {
  const next = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch {}
  paintTheme();
};
try { const th = localStorage.getItem("theme"); if (th) document.documentElement.dataset.theme = th; } catch {}
paintTheme();

let qt;
$("#q").addEventListener("input", (e) => {
  clearTimeout(qt);
  qt = setTimeout(() => { state.q = e.target.value.trim(); if (state.q && state.view === "home") state.view = "all"; if (state.q && (state.sort === "recent" || state.sort === "saved")) { state.sort = "relevance"; $("#sort").value = "relevance"; } load(); }, 250);
});

$("#surpriseBtn").onclick = async () => {
  const { items } = await api("/api/items?view=unread&sort=random&limit=1");
  if (!items.length) return toast("No te queda nada por leer 🎉");
  openItem(items[0]);
};

const drop = $("#drop");
$("#fileInput").onchange = (e) => uploadFiles(e.target.files);
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => uploadFiles(e.dataTransfer.files));

// Atajos: / buscar · j/k moverse · Enter abrir · f favorito · r leído · e archivar · Esc cerrar
document.addEventListener("keydown", async (e) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
    if (e.key === "Escape") {
      const el = document.activeElement;
      el.blur();
      // Escape en la búsqueda vacía vuelve a Inicio
      if (el.id === "q" && !el.value && state.view !== "home") { state.view = "home"; refresh(); }
    }
    return;
  }
  if (e.key === "/") { e.preventDefault(); return $("#q").focus(); }
  if (e.key === "Escape") {
    if ($("#sidebar").classList.contains("open")) return setSheet(false);
    return closeDrawer();
  }
  const move = { j: 1, k: -1 }[e.key];
  if (move) {
    state.focus = Math.max(0, Math.min(state.items.length - 1, state.focus + move));
    document.querySelectorAll(".card.focused").forEach((c) => c.classList.remove("focused"));
    const el = $(`.card[data-i="${state.focus}"]`);
    el?.classList.add("focused"); el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (state.open) openItem(state.items[state.focus]);
    return;
  }
  const it = state.open || state.items[state.focus];
  if (!it) return;
  if (e.key === "Enter" && !state.open) return openItem(it);
  const field = { f: "favorite", r: "is_read", e: "archived" }[e.key];
  if (field) {
    await patch(it, { [field]: !it[field] }); syncItem(it); loadStats();
    if (state.open) openItem(it);
    toast({ favorite: it.favorite ? "⭐ Favorito" : "Quitado de favoritos", is_read: it.is_read ? "✅ Leído" : "Marcado sin leer", archived: it.archived ? "🗄️ Archivado" : "📤 Desarchivado" }[field]);
  }
});

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add("hidden"), 1800);
}

// Lo que llega de la consola de X: por el enlace, o la copia pendiente si la página se recargó a medias.
const incoming = takeIncoming();
const pending = sessionStorage.getItem("tweetshelf-import");
refresh();
if (incoming) receiveFromX(incoming);
else if (pending) receiveFromX(pending, true);
// Recarga con el lector abierto: la entrada ya existe y se reutiliza. Enlace directo: se deja la portada
// debajo (sin hash) y se abre encima, para que «atrás» no saque de Tweetshelf.
const deep = location.hash.match(/^#\/item\/([^/]+)$/);
if (history.state?.reader) openReader(history.state.reader);
else if (deep) {
  history.replaceState(null, "", location.pathname + location.search);
  openReader(decodeURIComponent(deep[1]));
}
