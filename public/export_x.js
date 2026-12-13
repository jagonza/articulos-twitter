// Exporta a un JSON lo que has guardado o te ha gustado en X desde la última vez, para Tweetshelf.
//
// Uso (en Tweetshelf → Importar tienes un botón «Copiar script», que ya le dice lo que tienes):
//   1. Con tu sesión iniciada, abre tus guardados (x.com/i/bookmarks, o Historia → Guardados)
//      o tus me gusta (Historia → Me gusta, o x.com/tu_usuario/likes).
//   2. Abre la consola del navegador (Cmd+Opt+J en Chrome / Cmd+Opt+K en Firefox).
//   3. Pega este script entero (no su nombre) y pulsa Enter.
//      La primera vez Chrome pide escribir `allow pasting` antes de dejarte pegar.
//   4. Baja la lista desde lo más reciente y para al llegar a lo que ya tienes en Tweetshelf: sólo exporta lo nuevo.
//   5. Al terminar descargará un JSON. Súbelo en Tweetshelf → Importar.
//
// Pide a X la misma lista que está mostrando la página, con todos los datos de cada tuit: texto
// completo, enlaces reales, imágenes, el tuit que cita y los «Artículos» de X. Los tuits citados
// se exportan también como elementos propios. Si X cambia algo y eso falla, recurre a leer la
// página mientras baja sola.
//
// En diciembre de 2026 X estrenó una web nueva (la «x-web»): las peticiones van a api.x.com/graphql/<id>/<nombre>,
// sólo con `variables`, y los tuits traen otros campos (details.full_text, url_entities, media_entities2…). El
// script entiende las dos versiones: la de antes (x.com/i/api/graphql, campos legacy.*) y la nueva.
//
// Al final abre la conversación de cada tuit con respuestas para ver si el autor sigue un hilo, y pide los
// tuits largos y los Artículos de X, que en la lista llegan recortados. Eso lo hace del más antiguo al más
// reciente: si se corta, lo terminado queda pegado a lo que ya tenías y la próxima vez no hay hueco.
//
// Para parar, `window.__stopExport = true` en la consola. Si para mientras baja la lista no descarga nada
// (quedaría un hueco entre lo nuevo y lo que ya tienes); si para al completar los tuits, descarga los ya completos.
(async () => {
  window.__stopExport = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...a) => console.log("%cTweetshelf", "color:#d9480f;font-weight:bold", ...a);
  // Token público del cliente web de X (el mismo que usa x.com para todas sus peticiones).
  const BEARER = "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";
  // La petición de la lista: la web antigua la llamaba Bookmarks/Likes; la nueva, BookmarkTimeline/likesQuery.
  const TIMELINE_RE = /\/graphql\/[\w-]+\/(Bookmarks|BookmarkTimeline|Likes|likesQuery)(?:[?/#]|$)/;
  const LIST_OPS = { bookmark: "BookmarkTimeline", like: "likesQuery" };
  const API_NEW = "https://api.x.com/graphql";

  // Ids que ya tiene Tweetshelf ({ bookmark: [...], like: [...] }). Los pone la app al pulsar «Copiar script»;
  // si el script se copia a mano llega null y se exporta la lista entera.
  const KNOWN = /*__TWEETSHELF_KNOWN__*/null;
  if (!KNOWN && !confirm("Tweetshelf: este script no se ha copiado desde la app, así que no sabe qué tienes ya y exportará la lista entera. ¿Seguimos?"))
    return log("Cancelado.");

  const items = new Map();
  let source = /\/likes/.test(location.pathname) ? "like" : "bookmark";
  const known = { bookmark: new Set(KNOWN?.bookmark || []), like: new Set(KNOWN?.like || []) };
  // Fase 1: los ids nuevos en el orden de la lista (más reciente primero).
  const order = [];
  let knownRun = 0, reachedEnd = false; // tuits conocidos seguidos; reachedEnd = ya llegamos a lo que tienes
  let listSeen = 0; // tuits de la lista leídos, nuevos o no: con 0 no se puede decir que no haya nada nuevo

  // Cabeceras de la sesión: las mismas en las dos webs. `modern` = web nueva (api.x.com, sin «features»).
  const csrf = document.cookie.match(/(?:^|;\s*)ct0=([^;]+)/)?.[1];
  const api = {
    modern: !window.webpackChunk_twitter_client_web,
    headers: {
      authorization: `Bearer ${BEARER}`,
      "x-csrf-token": csrf,
      "x-twitter-auth-type": "OAuth2Session",
      "x-twitter-active-user": "yes",
      "content-type": "application/json",
    },
    features: {}, // sólo web antigua
    pv: {}, // web nueva: variables que Relay añade a todas las peticiones (__relay_internal__pv__…)
  };

  // ---------------------------------------------------------------- lectura de tuits de la API

  // Lee un campo que según la versión viene en camelCase o en snake_case.
  const get = (o, camel) => o?.[camel] ?? o?.[camel.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase())];
  const unwrap = (r) => (r && r.tweet && !r.legacy && !r.details ? r.tweet : r);
  // Un tuit de verdad (no un aviso de «no disponible» ni una referencia con sólo el id).
  const isTweet = (t) => Boolean(t?.rest_id && (t.details || typeof t.legacy?.full_text === "string" || t.note_tweet));
  const authorOf = (t) => t.legacy?.user_id_str || t.core?.user_results?.rest_id || t.core?.user_results?.result?.rest_id;
  const parentOf = (t) => t.legacy?.in_reply_to_status_id_str || t.reply_to_results?.rest_id || null;
  const ARTICLE_RE = /\s*https?:\/\/(?:x|twitter)\.com\/i\/article\/\d+\S*/g;

  // Texto entero de un Artículo de X en Markdown (títulos, listas, negritas, enlaces e imágenes). Viene como
  // bloques de contenido al estilo Draft.js; si no, como texto plano.
  const STYLE_MD = { BOLD: "**", ITALIC: "*", STRIKETHROUGH: "~~" };
  const BLOCK_MD = { "header-one": "# ", "header-two": "## ", "header-three": "### ", "header-four": "#### ",
    "unordered-list-item": "- ", "ordered-list-item": "1. ", blockquote: "> " };

  function inlineMd(block, entity) {
    const text = block.text || "";
    const spans = [];
    const wrap = (offset, length, before, after) => {
      // Sin espacios dentro de las marcas, que Markdown no las entiende así.
      let start = offset, end = offset + length;
      while (start < end && /\s/.test(text[start])) start++;
      while (end > start && /\s/.test(text[end - 1])) end--;
      if (end > start) spans.push({ start, end, before, after });
    };
    for (const r of get(block, "entityRanges") || []) {
      const e = entity(r.key);
      const url = e?.data?.url || e?.data?.href;
      if (/^LINK$/i.test(e?.type || "") && /^https?:/.test(url || "")) wrap(r.offset, r.length, "[", `](${url})`);
    }
    for (const r of get(block, "inlineStyleRanges") || []) {
      const md = STYLE_MD[String(r.style).toUpperCase()];
      if (md) wrap(r.offset, r.length, md, md);
    }
    // Las marcas se anidan: la que abre antes (o es más larga) cierra después. Las que se solapan se recortan.
    spans.sort((x, y) => x.start - y.start || y.end - x.end);
    const stack = [];
    for (const sp of spans) {
      while (stack.length && stack[stack.length - 1].end <= sp.start) stack.pop();
      if (stack.length && sp.end > stack[stack.length - 1].end) sp.end = stack[stack.length - 1].end;
      stack.push(sp);
    }
    const open = Array.from({ length: text.length + 1 }, () => "");
    const close = Array.from({ length: text.length + 1 }, () => "");
    for (const sp of spans) {
      open[sp.start] += sp.before;
      close[sp.end] = sp.after + close[sp.end];
    }
    let out = "";
    for (let i = 0; i <= text.length; i++) out += close[i] + open[i] + (text[i] ?? "");
    return out;
  }

  function articleText(art) {
    if (!art) return null;
    const state = get(art, "contentState");
    const blocks = state?.blocks;
    if (Array.isArray(blocks) && blocks.length) {
      const map = get(state, "entityMap") || {};
      const entities = Array.isArray(map) ? Object.fromEntries(map.map((e) => [String(e.key), e.value])) : map;
      const entity = (k) => entities[String(k)] || null;
      const mediaUrl = {};
      for (const m of get(art, "mediaEntities") || []) {
        const info = get(m, "mediaInfo");
        const url = get(info, "originalImgUrl") || get(get(info, "previewImage"), "originalImgUrl") || m.media_url_https;
        if (url) for (const k of [get(m, "mediaId"), get(m, "mediaKey"), m.id]) if (k) mediaUrl[String(k)] = url;
      }
      const out = [];
      let prevList = null;
      for (const b of blocks) {
        if (b.type === "atomic") {
          for (const r of get(b, "entityRanges") || []) {
            const e = entity(r.key);
            const type = String(e?.type || "").toUpperCase();
            if (type === "MEDIA" || type === "IMAGE") {
              for (const it of get(e.data, "mediaItems") || [{ mediaId: get(e.data, "mediaId") }]) {
                const url = mediaUrl[String(get(it, "mediaId"))] || mediaUrl[String(get(it, "localMediaId"))] || e.data?.url || e.data?.src;
                if (url) out.push(`![${(e.data?.caption || "").replace(/[\[\]]/g, "")}](${url})`);
              }
            } else if (type === "DIVIDER") out.push("---");
            else if (type === "TWEET" && get(e.data, "tweetId")) out.push(`https://x.com/i/status/${get(e.data, "tweetId")}`);
          }
          prevList = null;
          continue;
        }
        if (!(b.text || "").trim()) { prevList = null; continue; }
        const isList = /list-item$/.test(b.type);
        const line = (BLOCK_MD[b.type] || "") + inlineMd(b, entity);
        if (b.type === "code-block") out.push("```\n" + b.text + "\n```");
        // Los elementos de una lista van seguidos; el resto, en párrafos.
        else if (isList && prevList === b.type) out[out.length - 1] += "\n" + line;
        else out.push(line);
        prevList = isList ? b.type : null;
      }
      const md = out.join("\n\n").trim();
      if (md) return md;
    }
    const plain = get(art, "plainText");
    if (typeof plain === "string" && plain.trim()) return plain.trim();
    return null;
  }

  function toItem(raw, src) {
    const r = unwrap(raw);
    if (!isTweet(r)) return null;
    const L = r.legacy || {};
    const u = r.core?.user_results?.result || {};
    const handle = u.core?.screen_name || u.legacy?.screen_name || null;
    const note = r.note_tweet?.note_tweet_results?.result;
    const ents = L.entities || {};
    const urlEnts = [...(ents.urls || []), ...(r.url_entities || []), ...(get(note, "entitySet")?.urls || [])];
    const quoted = unwrap(r.quoted_tweet_results?.result || r.quoted_status_result?.result);
    const art = r.article?.article_results?.result;
    const fullText = articleText(art);
    let text = note?.text;
    if (!text && r.details) {
      // La web nueva manda el texto con el enlace t.co de la foto o la cita al final; display_text_range
      // dice dónde acaba lo que se lee (contado en caracteres Unicode, no en unidades de JS).
      const chars = Array.from(r.details.full_text || "");
      const [a, b] = r.details.display_text_range || [0, chars.length];
      text = chars.slice(a, b).join("");
    }
    if (!text) text = L.full_text || r.details?.full_text || "";
    // El enlace al propio artículo es el último t.co del tuit: se quita antes de expandir los demás.
    if (art?.rest_id) text = text.replace(/\s*https:\/\/t\.co\/\w+\s*$/, "");
    // Sustituye los t.co por la URL real y quita los que apuntan a la propia imagen, al artículo o a la cita.
    for (const e of urlEnts) if (e.url && e.expanded_url) text = text.split(e.url).join(e.expanded_url);
    for (const m of [...(ents.media || []), ...(r.media_entities2 || [])]) if (m.url) text = text.split(m.url).join("");
    text = text.replace(ARTICLE_RE, "");
    const quotedOk = isTweet(quoted) ? quoted : null;
    if (quotedOk) text = text.replace(new RegExp(`\\s*https?://(x|twitter)\\.com/\\S+/status/${quotedOk.rest_id}\\S*`, "g"), "");
    const links = urlEnts.map((e) => e.expanded_url).filter((l) => l && !/^https?:\/\/(x|twitter)\.com\/i\/article\//.test(l));
    const media = r.media_entities2?.length ? r.media_entities2 : (L.extended_entities?.media || ents.media || []);
    const cover = art && (get(art, "coverMedia") || get(art, "coverMediaResults")?.result);
    const created = r.details?.created_at_ms ? new Date(Number(r.details.created_at_ms))
      : L.created_at ? new Date(L.created_at) : null;
    return {
      id: r.rest_id,
      source: src,
      text: text.trim(),
      author_handle: handle,
      author_name: u.core?.name || u.legacy?.name || null,
      author_avatar: u.avatar?.image_url || u.legacy?.profile_image_url_https || null,
      created: created && !isNaN(created) ? created.toISOString() : null,
      url: handle ? `https://x.com/${handle}/status/${r.rest_id}` : `https://x.com/i/web/status/${r.rest_id}`,
      links: [...new Set(links)],
      media: media.map((m) => m.media_url_https).filter(Boolean),
      quoted_id: quotedOk?.rest_id || null,
      x_article: art?.rest_id ? {
        url: `https://x.com/i/article/${art.rest_id}`,
        title: art.title || null,
        excerpt: get(art, "previewText") || null,
        text: fullText,
        image: get(get(cover, "mediaInfo"), "originalImgUrl") || null,
      } : null,
      // En las listas X sólo manda el principio de los tuits largos y de los artículos: luego se pide el resto.
      _needsFull: Boolean((art?.rest_id && !fullText) || (r.note_tweet && !note?.text)
        || (!note?.text && text.length >= 250)),
      _threadRoot: src === "quoted" ? null : threadRoot(r),
      _quoted: quotedOk,
    };
  }

  // ¿Es parte de un hilo del propio autor? Devuelve el tuit desde el que abrir la conversación.
  function threadRoot(r) {
    const L = r.legacy || {};
    if (L.self_thread?.id_str) return L.self_thread.id_str;
    const replyTo = L.in_reply_to_user_id_str || r.reply_to_user_results?.rest_id;
    // Si responde a su propio autor está dentro de un hilo: la web nueva no dice dónde empieza, pero la
    // conversación del propio tuit trae los de antes.
    if (replyTo && replyTo === authorOf(r)) return L.conversation_id_str || r.rest_id;
    // La lista no trae las respuestas: cualquier tuit con respuestas puede tener continuación del autor, y sólo
    // abriendo su conversación se sabe.
    const replies = r.counts?.reply_count ?? L.reply_count;
    return replies === 0 ? null : r.rest_id;
  }

  // Devuelve true si el tuit es nuevo en la lista (o estaba sólo como citado).
  function addTweet(raw, src) {
    const it = toItem(raw, src);
    if (!it) return false;
    const quoted = it._quoted;
    delete it._quoted;
    if (!it._needsFull) delete it._needsFull;
    if (!it._threadRoot) delete it._threadRoot;
    const prev = items.get(it.id);
    // Un tuit que ya teníamos como citado gana la fuente principal si además está en la lista.
    const takes = !prev || prev.source === "quoted";
    if (takes) items.set(it.id, it);
    if (quoted && !items.has(quoted.rest_id)) addTweet(quoted, "quoted");
    return takes;
  }

  // Cuenta los tuits conocidos seguidos. Diez seguidos sólo se dan al llegar a la zona ya importada: si vuelves a
  // guardar algo viejo, sube arriba del todo, y con uno solo se perderían los nuevos que hay debajo.
  function countKnown(id) {
    listSeen++;
    if (!known[source].has(id)) { knownRun = 0; return false; }
    if (++knownRun >= 10) reachedEnd = true;
    return true;
  }

  // Un tuit de la lista (no los citados): los conocidos cuentan para parar y los nuevos se guardan.
  function takeEntry(raw) {
    if (reachedEnd) return;
    const t = unwrap(raw);
    if (!isTweet(t) || countKnown(t.rest_id)) return;
    if (addTweet(t, source)) order.push(t.rest_id);
  }

  // Los tuits de una entrada de la lista (una o varias si es un módulo), sin entrar en los que citan.
  function tweetsIn(o, out = []) {
    if (!o || typeof o !== "object") return out;
    if (Array.isArray(o)) { o.forEach((x) => tweetsIn(x, out)); return out; }
    for (const k in o) {
      if (k === "tweet_results" || k === "tweetResults") { if (o[k]?.result) out.push(o[k].result); }
      else tweetsIn(o[k], out);
    }
    return out;
  }

  // El cursor de la página siguiente: en la web antigua la entrada se llama cursor-bottom-…; en la nueva
  // lleva cursor_type "Bottom".
  function bottomCursor(entry, id) {
    let hit = null;
    (function walk(o) {
      if (hit || !o || typeof o !== "object") return;
      const type = o.cursor_type || o.cursorType;
      if (typeof o.value === "string" && (/^bottom$/i.test(type || "") || (!type && /^cursor-bottom/.test(id)))) { hit = o.value; return; }
      for (const k in o) walk(o[k]);
    })(entry);
    return hit;
  }

  // Recorre la respuesta buscando las entradas de tuits y el cursor de la página siguiente.
  function parsePage(json) {
    let seen = 0, cursor = null;
    (function walk(o) {
      if (!o || typeof o !== "object") return;
      if (Array.isArray(o)) return o.forEach(walk);
      const id = o.entryId ?? o.entry_id;
      if (typeof id === "string") {
        if (/^cursor-/.test(id) || o.content?.cursor_type || o.content?.cursorType || o.content?.__typename === "TimelineTimelineCursor") {
          cursor = bottomCursor(o, id) || cursor;
          return;
        }
        if (/^promoted/.test(id)) return;
        for (const t of tweetsIn(o.content ?? o)) { seen++; takeEntry(t); }
        return;
      }
      for (const k in o) walk(o[k]);
    })(json);
    return { seen, cursor };
  }

  // ---------------------------------------------------------------- dónde están las peticiones de X

  // Las peticiones internas de X se identifican por un id que cambia con cada versión de x.com. Se busca en el
  // código de la página: en la web nueva, `params:{id:"…",…,name:"BookmarkTimeline"…}` de Relay; en la antigua,
  // `queryId:"…",…operationName:"TweetDetail"` de webpack.
  const opRe = (op) => new RegExp(
    `id:\\s*[\`"']([\\w-]+)[\`"'],\\s*metadata:\\s*\\{[^{}]*\\},\\s*name:\\s*[\`"']${op}[\`"']`
    + `|queryId:\\s*[\`"']([\\w-]+)[\`"'][^{}]{0,300}?operationName:\\s*[\`"']${op}[\`"']`
    + `|operationName:\\s*[\`"']${op}[\`"'][^{}]{0,300}?queryId:\\s*[\`"']([\\w-]+)[\`"']`);

  function searchCode(code, ops, found) {
    for (const op of ops) {
      if (found[op] || !code.includes(op)) continue;
      const m = code.match(opRe(op));
      if (m) found[op] = m[1] || m[2] || m[3];
    }
  }

  const codeCache = new Map();
  async function fetchCode(url) {
    if (!codeCache.has(url)) codeCache.set(url, fetch(url).then((r) => (r.ok ? r.text() : "")).catch(() => ""));
    return codeCache.get(url);
  }

  async function findQueries(ops) {
    const found = {};
    const done = () => ops.every((o) => found[o]);
    // Web antigua: el código ya cargado está en los módulos de webpack.
    for (const key of Object.keys(window).filter((k) => k.startsWith("webpackChunk"))) {
      for (const chunk of window[key] || []) {
        for (const fn of Object.values(chunk?.[1] || {})) {
          try { searchCode(String(fn), ops, found); } catch { /* módulo ilegible */ }
        }
      }
    }
    if (done()) return found;
    // Los .js de la página. La web nueva trocea el código en cientos de ficheros: los cargados no siempre
    // aparecen en performance (su lista se llena), así que se leen también los que nombra el propio código
    // (`__vite__mapDeps`), que son todos.
    const isJs = (n) => /abs\.twimg\.com\/.+\.js(\?|$)/.test(n);
    const queue = [...new Set([
      ...[...document.querySelectorAll("script[src], link[href$='.js']")].map((e) => e.src || e.href),
      ...performance.getEntriesByType("resource").map((e) => e.name),
    ].filter(isJs))].sort((x, y) => /\/main\.|entry-client/.test(y) - /\/main\.|entry-client/.test(x));
    const queued = new Set(queue);
    let i = 0, busy = 0;
    const worker = async () => {
      while (!done()) {
        // La cola crece al leer cada fichero: sólo se acaba cuando está vacía y nadie está leyendo.
        if (i >= queue.length) { if (!busy) break; await sleep(50); continue; }
        const url = queue[i++];
        busy++;
        const code = await fetchCode(url);
        busy--;
        searchCode(code, ops, found);
        const base = url.match(/^(.*\/)assets\/[^/]+\.js/)?.[1] || url.replace(/[^/]+$/, "");
        for (const m of code.matchAll(/m\.f=\[([^\]]+)\]/g)) {
          for (const dep of m[1].match(/[\w./-]+\.js/g) || []) {
            const full = base + dep.replace(/^\.?\//, "");
            if (!queued.has(full)) { queued.add(full); queue.push(full); }
          }
        }
      }
    };
    await Promise.all(Array.from({ length: 12 }, worker));
    return found;
  }

  // Una petición GraphQL de X. En la web nueva, si falta alguna variable X dice cuál («must be defined»): se pone
  // y se repite. En la antigua pasa igual con los «features».
  async function gql(op, qid, variables, { tries = 30 } = {}) {
    const vars = { ...(api.modern ? api.pv : {}), ...variables };
    const features = { ...api.features };
    for (let attempt = 0; attempt < tries; attempt++) {
      let url;
      if (api.modern) {
        url = new URL(`${API_NEW}/${qid}/${op}`);
        url.searchParams.set("variables", JSON.stringify(vars));
      } else {
        url = new URL(`/i/api/graphql/${qid}/${op}`, location.origin);
        url.searchParams.set("variables", JSON.stringify(vars));
        url.searchParams.set("features", JSON.stringify(features));
        url.searchParams.set("fieldToggles", JSON.stringify({ withArticleRichContentState: true, withArticlePlainText: true }));
      }
      const r = await fetch(url.href, { headers: api.headers, credentials: "include" });
      if (r.status === 429) {
        const reset = Number(r.headers.get("x-rate-limit-reset")) * 1000;
        const wait = Math.min(Math.max(reset - Date.now(), 30000), 15 * 60000);
        log(`X pide esperar; sigo en ${Math.round(wait / 60000)} min…`);
        await sleep(wait);
        continue;
      }
      const body = await r.json().catch(() => null);
      const errors = body?.errors || [];
      const missingVar = errors.map((e) => (e.path?.[0] === "variable" ? e.path[1] : null)).filter((v) => v && !(v in vars));
      if (!r.ok && missingVar.length) {
        // X sólo dice una cada vez. Las de Relay valen para todas las peticiones: se guardan para no volver a preguntar.
        for (const v of missingVar) {
          vars[v] = /isloggedin/i.test(v);
          if (v.startsWith("__relay_internal__pv__")) api.pv[v] = vars[v];
        }
        continue;
      }
      const missing = errors.flatMap((e) => (e.message || "").match(/features cannot be null: (.+)/)?.[1].split(/,\s*/) || []);
      if (!r.ok && missing.length) { missing.forEach((f) => (features[f.trim()] = true)); continue; }
      if (!r.ok) throw new Error(`X respondió ${r.status}${errors[0]?.message ? ` (${errors[0].message})` : ""}`);
      return body?.data || null;
    }
    throw new Error(`X no acepta la petición ${op}`);
  }

  // ---------------------------------------------------------------- recorrer la lista con la API

  // La petición de la lista que ya hizo la página (performance) o la que hace al bajar un poco.
  function findInPerformance() {
    const urls = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => TIMELINE_RE.test(n));
    return urls.pop() || null;
  }

  async function captureByScrolling() {
    let captured = null;
    const origFetch = window.fetch;
    const origOpen = XMLHttpRequest.prototype.open;
    const check = (u) => { if (u && TIMELINE_RE.test(String(u))) captured = new URL(String(u), location.href).href; };
    window.fetch = function (input) {
      check(typeof input === "string" || input instanceof URL ? input : input?.url);
      return origFetch.apply(this, arguments);
    };
    XMLHttpRequest.prototype.open = function (method, u) {
      check(u);
      return origOpen.apply(this, arguments);
    };
    try {
      for (let i = 0; i < 12 && !captured; i++) {
        scrollDown();
        await sleep(800);
      }
    } finally {
      window.fetch = origFetch;
      XMLHttpRequest.prototype.open = origOpen;
      window.scrollTo(0, 0);
    }
    return captured;
  }

  // Si no se ve la petición, se monta a partir del código de la página (web nueva).
  async function buildListRequest() {
    if (!api.modern) return null;
    const op = LIST_OPS[source];
    log("Buscando en el código de X cómo pide la lista…");
    const found = await findQueries([op]);
    if (!found[op]) return null;
    const url = new URL(`${API_NEW}/${found[op]}/${op}`);
    const variables = { count: 20 };
    if (source === "like") {
      // El id de tu cuenta va en la cookie twid («u=123…»).
      const uid = decodeURIComponent(document.cookie.match(/(?:^|;\s*)twid=([^;]+)/)?.[1] || "").match(/\d+/)?.[0];
      if (!uid) return null;
      variables.userId = uid;
    }
    url.searchParams.set("variables", JSON.stringify(variables));
    return url.href;
  }

  async function exportViaApi() {
    const template = findInPerformance() || (await buildListRequest()) || (await captureByScrolling());
    if (!template) throw new Error("no encuentro la petición de la lista");
    const url = new URL(template);
    const op = url.pathname.split("/").filter(Boolean).pop();
    source = /like/i.test(op) ? "like" : "bookmark";
    api.modern = !url.pathname.startsWith("/i/api/");
    const variables = JSON.parse(url.searchParams.get("variables") || "{}");
    delete variables.cursor;
    if (!api.modern) variables.count = 100;
    for (const [k, v] of Object.entries(variables)) if (k.startsWith("__relay_internal__pv__")) api.pv[k] = v;
    api.features = JSON.parse(url.searchParams.get("features") || "{}");
    const qid = url.pathname.split("/").filter(Boolean).slice(-2)[0];
    log(`Exportando ${source === "like" ? "me gusta" : "guardados"} desde la API de X…`);
    let cursor = null, emptyPages = 0, pages = 0;
    while (!window.__stopExport) {
      if (cursor) variables.cursor = cursor;
      const data = await gql(op, qid, variables);
      const page = parsePage(data);
      pages++;
      // Una primera página sin ningún tuit que entendamos no es «no hay nada»: es que X ha cambiado la respuesta.
      if (pages === 1 && !page.seen) throw new Error("la respuesta de X no trae tuits que sepa leer");
      log(`${order.length} tuits nuevos recogidos…`);
      emptyPages = page.seen ? 0 : emptyPages + 1;
      if (reachedEnd) break;
      // Sin cursor, con el mismo de antes o dos páginas sin tuits: X ya no tiene más lista.
      if (!page.cursor || page.cursor === cursor || emptyPages >= 2) { reachedEnd = true; break; }
      cursor = page.cursor;
      await sleep(1200);
    }
  }

  // ---------------------------------------------------------------- texto completo, hilos y artículos

  const PHASE2_OPS = ["TweetResultByRestId", "TweetDetail", "ArticleByTweetId"];

  // Busca en una respuesta el tuit con ese id (TweetDetail devuelve la conversación entera).
  function findTweet(json, id) {
    let hit = null;
    (function walk(o) {
      if (hit || !o || typeof o !== "object") return;
      const t = unwrap(o);
      if (t?.rest_id === id && isTweet(t)) { hit = t; return; }
      for (const k in o) walk(o[k]);
    })(json);
    return hit;
  }

  const detailVars = (id) => (api.modern
    ? { focalTweetId: id, rankingMode: "Relevance", referrer: "tweet", withFocalTweet: true }
    : { focalTweetId: id, with_rux_injections: false, rankingMode: "Relevance", includePromotedContent: false,
      withCommunity: true, withQuickPromoteEligibilityTweetFields: false, withBirdwatchNotes: false, withVoice: true });

  async function fetchFullTweet(found, id) {
    if (found.TweetResultByRestId) {
      const vars = api.modern ? { restId: id, withFocalTweet: true }
        : { tweetId: id, withCommunity: false, includePromotedContent: false, withVoice: false };
      return findTweet(await gql("TweetResultByRestId", found.TweetResultByRestId, vars), id);
    }
    return findTweet(await gql("TweetDetail", found.TweetDetail, detailVars(id)), id);
  }

  // El cuerpo de un Artículo de X. La web nueva lo pide aparte (ArticleByTweetId).
  async function fetchArticleText(found, id) {
    if (!found.ArticleByTweetId) return null;
    const data = await gql("ArticleByTweetId", found.ArticleByTweetId, { restId: id });
    let art = null;
    (function walk(o) {
      if (art || !o || typeof o !== "object") return;
      if (get(o, "contentState") || typeof get(o, "plainText") === "string") { art = o; return; }
      for (const k in o) walk(o[k]);
    })(data);
    return articleText(art);
  }

  // Pasa a un elemento lo que trae la versión completa de su tuit (texto entero y cuerpo del artículo).
  function applyFull(it, full) {
    if (!full) return false;
    let fixed = false;
    if (it._fromPage) {
      // Lo leído de la página es un apaño: si X da el tuit entero, se queda con todo menos la fuente.
      const { source: _s, _threadRoot, _needsFull, ...rest } = full;
      Object.assign(it, rest);
      if (_threadRoot) it._threadRoot = _threadRoot;
      else delete it._threadRoot;
      delete it._fromPage;
      return true;
    }
    if (full.text && full.text !== it.text) { it.text = full.text; it.links = full.links; fixed = true; }
    if (full.x_article?.text) {
      const fresh = Object.fromEntries(Object.entries(full.x_article).filter(([, v]) => v));
      it.x_article = { ...it.x_article, ...fresh };
      fixed = true;
    }
    return fixed;
  }

  // Un elemento: su hilo (si es de un autor que sigue en su propia conversación) y su texto completo.
  // Un fallo sólo se registra: el elemento cuenta como terminado, igual que si no tuviera hilo.
  const stats = { threads: 0, texts: 0 };
  async function completeItem(found, it) {
    if (it._fromPage && (found.TweetResultByRestId || found.TweetDetail)) {
      try {
        const raw = await fetchFullTweet(found, it.id);
        const full = toItem(raw, it.source);
        if (full) {
          const quoted = full._quoted;
          delete full._quoted;
          applyFull(it, full);
          if (quoted && !items.has(quoted.rest_id)) addTweet(quoted, "quoted");
        }
      } catch (e) { log(`No he podido completar ${it.id}: ${e.message}`); }
      await sleep(700);
    }
    if (it._threadRoot && found.TweetDetail) {
      try {
        const data = await gql("TweetDetail", found.TweetDetail, detailVars(it._threadRoot));
        const byId = {};
        (function walk(o) {
          if (!o || typeof o !== "object") return;
          const t = unwrap(o);
          if (isTweet(t) && !byId[t.rest_id]) byId[t.rest_id] = t;
          for (const k in o) walk(o[k]);
        })(data);
        // Sube mientras el tuit responda al mismo autor y luego baja por sus respuestas a sí mismo.
        let cur = byId[it._threadRoot] || byId[it.id];
        while (cur && byId[parentOf(cur)] && authorOf(byId[parentOf(cur)]) === authorOf(cur)) cur = byId[parentOf(cur)];
        const chain = [];
        while (cur && chain.length < 100) {
          chain.push(cur);
          const prev = cur;
          cur = Object.values(byId).find((t) => parentOf(t) === prev.rest_id && authorOf(t) === authorOf(prev));
        }
        if (chain.length > 1 && chain.some((t) => t.rest_id === it.id)) {
          it.thread = chain.map((t) => toItem(t, it.source)).map((t) => ({ id: t.id, text: t.text, media: t.media, links: t.links }));
          stats.threads++;
        }
        if (it._needsFull && byId[it.id] && applyFull(it, toItem(byId[it.id], it.source))) delete it._needsFull;
      } catch (e) { log(`No he podido traer el hilo de ${it.id}: ${e.message}`); }
      await sleep(700);
    }
    if (it._needsFull && (found.TweetResultByRestId || found.TweetDetail)) {
      try {
        if (applyFull(it, toItem(await fetchFullTweet(found, it.id), it.source))) stats.texts++;
      } catch (e) { log(`No he podido completar ${it.id}: ${e.message}`); }
      await sleep(700);
    }
    if (it.x_article && !it.x_article.text) {
      try {
        const text = await fetchArticleText(found, it.id);
        if (text) { it.x_article.text = text; stats.texts++; }
      } catch (e) { log(`No he podido traer el Artículo de ${it.id}: ${e.message}`); }
      await sleep(700);
    }
    delete it._needsFull;
    delete it._fromPage;
  }

  // ---------------------------------------------------------------- plan B: leer la página mientras baja

  // Baja la lista: en la web nueva no siempre se desplaza la ventana, así que también se lleva el último tuit a la vista.
  function scrollDown() {
    const all = document.querySelectorAll("article");
    all[all.length - 1]?.scrollIntoView({ block: "start" });
    window.scrollBy(0, window.innerHeight * 0.9);
  }

  // Un tuit de la página. Vale para la web antigua (data-testid) y la nueva (ids «…-time», «…-text»).
  function readArticle(a) {
    const timeLink = a.querySelector('a[id$="-time"][href*="/status/"]')
      || a.querySelector('a[href*="/status/"] time')?.closest("a")
      || [...a.querySelectorAll('a[href*="/status/"]')].find((l) => /^\/[^/]+\/status\/\d+$/.test(l.getAttribute("href")));
    const m = timeLink?.getAttribute("href")?.match(/^\/([^/]+)\/status\/(\d+)/);
    if (!m) return null;
    const textEl = a.querySelector('[data-testid="tweetText"], [id$="-text"]') || a.querySelector("div[lang]");
    const links = new Set();
    a.querySelectorAll('[data-testid="tweetText"] a[href], [data-testid="card.wrapper"] a[href], [id$="-text"] a[href], a[href^="https://t.co/"]').forEach((l) => {
      if (/^https?:/.test(l.href) && !/^https?:\/\/(x|twitter)\.com\//.test(l.href)) links.add(l.href);
    });
    const xArticle = a.querySelector('a[href*="/article/"]');
    const articleTitle = xArticle?.innerText.split("\n").map((t) => t.trim()).find((t) => t.length > 3 && t !== "Artículo" && t !== "Article");
    const time = timeLink.querySelector("time")?.getAttribute("datetime");
    return {
      id: m[2],
      source,
      author_handle: m[1],
      author_name: (a.querySelector('[data-testid="User-Name"] span') || a.querySelector(`a[href="/${m[1]}"] [dir="auto"]`))?.innerText || null,
      author_avatar: (a.querySelector('[data-testid="Tweet-User-Avatar"] img') || a.querySelector("[data-post-avatar] img") || a.querySelector('img[alt^="@"]'))?.src || null,
      created: time || null,
      url: `https://x.com/${m[1]}/status/${m[2]}`,
      text: [textEl?.innerText, articleTitle && `📰 ${articleTitle}`].filter(Boolean).join("\n\n"),
      links: [...links],
      // Los vídeos van en videoPlayer; su póster es la miniatura *_video_thumb, que la app reconoce.
      media: [
        ...[...a.querySelectorAll('[data-testid="tweetPhoto"] img, img[src*="pbs.twimg.com/media/"]')].map((i) => i.src.replace(/name=\w+/, "name=large")),
        ...[...a.querySelectorAll("video[poster]")].map((v) => v.poster),
      ].filter((u, i, all) => u && all.indexOf(u) === i),
      // Luego se pide el tuit entero a X; si no se puede, se queda esto.
      _fromPage: true,
      _threadRoot: m[2],
    };
  }

  async function exportViaPage() {
    log("Leyendo la página mientras baja…");
    const seen = new Set();
    let idle = 0;
    while (idle < 8 && !window.__stopExport && !reachedEnd) {
      const before = seen.size;
      // Los tuits citados van dentro del tuit que los cita: sólo cuentan los de primer nivel.
      document.querySelectorAll("article").forEach((a) => {
        if (reachedEnd || a.parentElement?.closest("article")) return;
        const it = readArticle(a);
        if (!it || seen.has(it.id)) return;
        seen.add(it.id);
        if (countKnown(it.id)) return;
        items.set(it.id, it);
        order.push(it.id);
      });
      scrollDown();
      await sleep(1200);
      idle = seen.size === before ? idle + 1 : 0;
      log(`${order.length} tuits nuevos recogidos (${seen.size} leídos)…`);
    }
    // Ocho vueltas sin nada visible nuevo: X ya no tiene más lista. Pero sólo si se llegó a leer algo.
    if (idle >= 8 && !window.__stopExport && seen.size) reachedEnd = true;
  }

  // ---------------------------------------------------------------- ejecución

  // Fase 1: recorrer la lista. Si no llega a lo que ya tienes, no se descarga nada (quedaría un hueco).
  try {
    await exportViaApi();
  } catch (e) {
    log(`No he podido usar la API de X (${e.message}).`);
    if (!order.length) {
      // Lo leído hasta el fallo no vale: se empieza de cero leyendo la página.
      items.clear(); knownRun = 0; listSeen = 0; reachedEnd = false;
      window.scrollTo(0, 0);
      await sleep(800);
      await exportViaPage();
    }
  }
  if (!listSeen) return log("No he podido leer ningún tuit de la lista, así que no sé si hay algo nuevo y no descargo nada.",
    "Comprueba que estás en tus guardados o me gusta, con la lista a la vista. Si sigue igual, X ha vuelto a cambiar la web: avisa para arreglar el script.");
  if (!reachedEnd) return log("He parado antes de llegar a lo que ya tienes, así que no descargo nada (quedaría un hueco).", "Vuelve a lanzar el script.");
  if (!order.length) return log(`No hay nada nuevo desde la última vez (he mirado ${listSeen} tuits y ya los tenías todos).`);
  log(`${order.length} ${source === "like" ? "me gusta" : "guardados"} nuevos. Ahora completo hilos y textos, del más antiguo al más reciente…`);

  // Fase 2: completar del más antiguo al más reciente. Si se corta, lo terminado queda pegado a lo que ya había.
  let found = {};
  try { found = await findQueries(PHASE2_OPS.filter((op) => api.modern || op !== "ArticleByTweetId")); }
  catch (e) { log(`No he podido completar los textos largos o los hilos (${e.message}).`); }
  const withThread = [...items.values()].filter((it) => it._threadRoot).length;
  const withLong = [...items.values()].filter((it) => it._needsFull || it._fromPage).length;
  if (withThread && !found.TweetDetail) log(`Hay ${withThread} posibles hilos, pero no encuentro cómo pedirlos.`,
    "Abre un tuit cualquiera, vuelve a esta lista y lanza el script otra vez.");
  if (withLong && !found.TweetResultByRestId && !found.TweetDetail) log("No encuentro cómo pedir los tuits completos; algunos textos quedarán recortados.",
    "Abre un tuit cualquiera, vuelve a esta lista y lanza el script otra vez.");

  const done = [];
  for (const id of [...order].reverse()) {
    if (window.__stopExport) break;
    const it = items.get(id);
    await completeItem(found, it);
    const q = it.quoted_id && items.get(it.quoted_id);
    if (q?.source === "quoted") await completeItem(found, q);
    done.push(id);
    if (done.length % 10 === 0) log(`${done.length}/${order.length} completados…`);
  }
  if (!done.length) return log("Parado antes de completar ninguno; no descargo nada.");
  log(`Hilos encontrados: ${stats.threads}. Textos completados: ${stats.texts}.`);

  // Lo terminado, del más antiguo al más reciente. Un citado que sólo llegó por citar va justo antes del tuit que lo cita.
  const list = [];
  const placed = new Set();
  for (const id of done) {
    const it = items.get(id);
    const q = it.quoted_id && items.get(it.quoted_id);
    if (q?.source === "quoted" && !placed.has(q.id)) { list.push(q); placed.add(q.id); }
    list.push(it);
    placed.add(id);
  }
  list.forEach((it) => { delete it._needsFull; delete it._threadRoot; delete it._fromPage; });
  const quotedCount = list.filter((i) => i.source === "quoted").length;
  const blob = new Blob([JSON.stringify({ source, exported_at: new Date().toISOString(), items: list }, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: `${source === "like" ? "megusta" : "guardados"}-${new Date().toISOString().slice(0, 10)}.json`,
  });
  document.body.appendChild(a);
  a.click();
  const threadCount = list.filter((i) => i.thread).length;
  log(`Listo: ${list.length - quotedCount} ${source === "like" ? "me gusta" : "guardados"} y ${quotedCount} tuits citados exportados${threadCount ? `, con ${threadCount} hilos` : ""}.`);
  if (done.length < order.length) log(`Parado: exporto los ${done.length} más antiguos de ${order.length}; vuelve a lanzar el script para el resto.`);
})();
