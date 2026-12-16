#!/usr/bin/env node
/*
 Cosmic Library maintainer (Node 18+, no dependencies).

 node tools/maintain.js                 check every link, write data/link-status.json + data/link-report.md
 node tools/maintain.js --fix           also apply safe updates (permanent same-site redirects -> new URL)
 node tools/maintain.js --strict        one failure marks a link dead (default: 404/410 at once, others after 2 runs)
 node tools/maintain.js --prune         remove dead resources from the data files (kept in data/removed.json)
 node tools/maintain.js --discover      look for new resources listed in tools/sources.json -> data/candidates.json
 node tools/maintain.js --discover --auto-add [--max-add 20]   also add verified new finds to the library
 node tools/maintain.js --add inbox.txt add your own URLs (one per line: url | subject | level | type | stage | tags)
 Other flags: --dry (write nothing)  --no-probe  --data <dir>  --sources <file>  --only <id>  --concurrency 8  --timeout 15000
 The website hides resources whose status in data/link-status.json is "dead".
*/
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const A = process.argv.slice(2), has = f => A.includes(f);
const val = (f, d) => { const i = A.indexOf(f); return i >= 0 && A[i + 1] && !A[i + 1].startsWith("--") ? A[i + 1] : d; };
const DATA = path.resolve(val("--data", path.join(__dirname, "..", "data")));
const F = n => path.join(DATA, n);
const FIX = has("--fix"), STRICT = has("--strict"), DISC = has("--discover"), AUTO = has("--auto-add"),
  NOPROBE = has("--no-probe"), PRUNE = has("--prune"), DRY = has("--dry");
const CONC = +val("--concurrency", 8), TIMEOUT = +val("--timeout", 15000), MAXADD = +val("--max-add", 20);
const INBOX = val("--add", null), ONLY = val("--only", null), SOURCES = val("--sources", path.join(__dirname, "sources.json"));
const UA = "Mozilla/5.0 (compatible; CosmicLibraryLinkChecker/1.0)";
const today = () => new Date().toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const readJSON = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
const writeFile = (p, t) => { if (!DRY) fs.writeFileSync(p, t); };

function writeLib(lib) {
  const parts = Object.keys(lib).map(k => Array.isArray(lib[k])
    ? JSON.stringify(k) + ":[\n" + lib[k].map(x => JSON.stringify(x)).join(",\n") + "\n]"
    : JSON.stringify(k) + ":" + JSON.stringify(lib[k]));
  writeFile(F("library.json"), "{" + parts.join(",\n") + "}\n");
}
const writeStatus = st => { const o = {}; Object.keys(st).sort().forEach(k => o[k] = st[k]); writeFile(F("link-status.json"), JSON.stringify(o)); };

// ---------- URL helpers
function host(u) { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } }
function reg(h) { const p = h.split("."); if (p.length <= 2) return h; const l2 = p.slice(-2).join("."); return /^(co|com|org|ac|gov|edu|net)\.[a-z]{2}$/.test(l2) ? p.slice(-3).join(".") : l2; }
function norm(u) { try { const x = new URL(u); x.hash = ""; [...x.searchParams.keys()].filter(k => /^utm_/.test(k)).forEach(k => x.searchParams.delete(k)); return x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + x.search; } catch { return u; } }
const sameSite = (a, b) => reg(host(a)) === reg(host(b));
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const ent = s => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const clean = s => ent((s || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

// ---------- network
async function readLimited(res, limit) {
  try {
    const reader = res.body.getReader(), dec = new TextDecoder("utf-8", { fatal: false }); let out = "", n = 0;
    while (n < limit) { const { done, value } = await reader.read(); if (done) break; n += value.length; out += dec.decode(value, { stream: true }); }
    try { await reader.cancel(); } catch { /* ignore */ }
    return out;
  } catch { return ""; }
}
async function get(url) {
  let cur = url, hops = 0, first = null; const seen = new Set([url]);
  while (hops < 6) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT); let res;
    try {
      res = await fetch(cur, { redirect: "manual", signal: ac.signal, headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,*/*;q=0.8", "accept-language": "en" } });
    } catch (e) { clearTimeout(t); return { error: e.name === "AbortError" ? "timeout" : ((e.cause && (e.cause.code || e.cause.message)) || e.message) }; }
    clearTimeout(t);
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location"); try { res.body && res.body.cancel(); } catch { /* ignore */ }
      if (!loc) return { code: res.status, final: cur, error: "redirect without location" };
      if (first === null) first = res.status;
      const next = new URL(loc, cur).href; if (seen.has(next)) return { code: res.status, final: cur, error: "redirect loop" };
      seen.add(next); cur = next; hops++; continue;
    }
    const ct = res.headers.get("content-type") || ""; let body = "";
    if (res.status < 400 && /html|xml|text/i.test(ct)) body = await readLimited(res, 200000);
    else { try { res.body && res.body.cancel(); } catch { /* ignore */ } }
    return { code: res.status, final: cur, permanent: first === 301 || first === 308, redirected: cur !== url, body, deny: res.headers.get("x-deny-reason") };
  }
  return { error: "too many redirects" };
}
function meta(body) {
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body || ""), d = /<meta[^>]+(?:name|property)=["'](?:og:)?description["'][^>]*content=["']([^"']*)["']/i.exec(body || "")
    || /<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["'](?:og:)?description["']/i.exec(body || "");
  return { title: t ? clean(t[1]).slice(0, 160) : "", desc: d ? clean(d[1]).slice(0, 220) : "" };
}
function classify(r) {
  if (r.error) return { status: "fail", hard: false, why: r.error };
  if (r.deny) return { status: "uncertain", why: "blocked by network policy (" + r.deny + ")" };
  const c = r.code;
  if (c === 404 || c === 410) return { status: "fail", hard: true, why: "HTTP " + c };
  if (c >= 200 && c < 300) {
    const m = meta(r.body);
    if (m.title && m.title.length < 80 && /(^|\W)(404|page not found|not found|no longer available|does not exist|can.?t be found)(\W|$)/i.test(m.title)) return { status: "fail", hard: false, why: "looks like a soft 404 (title: " + m.title + ")", m };
    if (r.redirected && /consent\.|accounts\.google\.|\/login|\/signin/i.test(r.final)) return { status: "uncertain", why: "redirected to a login or consent page", m };
    return { status: "ok", m };
  }
  return { status: "uncertain", why: "HTTP " + c };
}
const LANGS = { en: "English", ar: "Arabic", de: "German" };
function pageLang(body) { const x = /<html[^>]*\blang=["']?([a-zA-Z]{2,3})/i.exec(body || ""); return x ? x[1].toLowerCase() : ""; }
const slots = {};
async function slot(h) { const prev = slots[h] || Promise.resolve(); let rel; slots[h] = new Promise(r => rel = r); await prev; await sleep(200); return rel; }
async function probe(url) { const rel = await slot(host(url)); try { return await get(url); } finally { rel(); } }
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.max(1, n) }, async () => { while (i < list.length) { const it = list[i++]; try { await fn(it); } catch (e) { console.error("error:", e.message); } } })); }

// ---------- check existing links
async function checkAll(lib, oss, st, rep) {
  const items = lib.resources.filter(r => !ONLY || r.id === ONLY).map(r => ({ id: r.id, title: r.title, url: r.url, ref: r }));
  let k = 0; (oss.stages || []).forEach(s => s.groups.forEach(g => g.courses.forEach(c => { if (!ONLY) items.push({ id: "ossu:" + k, title: c.title, url: c.url, ref: null }); k++; })));
  let done = 0;
  await pool(items, CONC, async it => {
    const prev = st[it.id] || {}, r = await probe(it.url), c = classify(r), rec = { checked: today(), code: r.code || null };
    if (c.status === "ok") {
      rec.status = "ok"; rec.fails = 0; rec.title = c.m.title || prev.title || ""; { const pl = pageLang(r.body); if (pl && !LANGS[pl] && it.ref && !/youtube\.com/.test(it.url)) rep.wrongLang.push({ it, lang: pl }); }
      if (prev.status === "dead") rep.revived.push(it);
      if (prev.title && c.m.title && prev.title.toLowerCase().replace(/\W+/g, "") !== c.m.title.toLowerCase().replace(/\W+/g, "")) rep.titleChanged.push({ it, from: prev.title, to: c.m.title });
      if (r.permanent && r.redirected && it.url.replace(/\/+$/, "") !== r.final.replace(/\/+$/, "")) {
        if (sameSite(it.url, r.final)) {
          if (FIX && it.ref) { rep.updated.push({ it, from: it.url, to: r.final }); it.ref.url = r.final; } else rep.moved.push({ it, to: r.final });
        } else rep.crossDomain.push({ it, to: r.final });
      }
    } else if (c.status === "uncertain") { rec.status = "uncertain"; rec.fails = prev.fails || 0; rec.why = c.why; }
    else {
      rec.fails = (prev.fails || 0) + 1; rec.why = c.why; rec.title = prev.title || "";
      rec.status = (c.hard || STRICT || rec.fails >= 2) ? "dead" : "uncertain";
    }
    st[it.id] = rec;
    if (++done % 50 === 0) console.log("  checked " + done + "/" + items.length);
  });
  return items;
}

// ---------- discovery
function mdLinks(t) { const out = [], re = /\[([^\]]{2,140})\]\((https?:\/\/[^)\s]+)\)/g; let m; while ((m = re.exec(t))) out.push([clean(m[1]), m[2]]); return out; }
function htmlLinks(t, base, pat) {
  const out = [], re = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi; let m; const rx = pat ? new RegExp(pat) : null;
  while ((m = re.exec(t))) { let u; try { u = new URL(ent(m[1]), base).href; } catch { continue; } if (!rx || rx.test(u)) out.push([clean(m[2]), u]); }
  return out;
}
const BLOCK = /(^|\.)(twitter|x|facebook|linkedin|instagram|discord|patreon|buymeacoffee|ko-fi|t\.me|telegram|reddit|amazon|paypal|shields|badgen|codecov|travis-ci)\./i;
function okCandidate(title, u) {
  if (!title || title.length < 3 || title.length > 120 || /^(here|link|home|website|source|code|pdf|more|read more|click here|link to)$/i.test(title)) return false;
  if (/\.(png|jpe?g|gif|svg|webp|zip|tar|gz|mp4)(\?|$)/i.test(u)) return false;
  if (BLOCK.test(host(u) + ".")) return false;
  if (/github\.com\/[^/]+\/[^/]+\/(issues|pull|pulls|actions|wiki|blob\/[^/]+\/(LICENSE|CONTRIBUTING))/i.test(u)) return false;
  return true;
}
async function discover(lib, st, rep) {
  const srcs = readJSON(SOURCES, []), known = new Set(lib.resources.map(r => norm(r.url))), cands = readJSON(F("candidates.json"), []);
  const knownC = new Set(cands.map(c => norm(c.url))), found = [];
  for (const s of srcs) {
    const r = await get(s.url);
    if (r.error || r.code !== 200) { rep.sources.push(s.name + ": could not read (" + (r.error || "HTTP " + r.code) + ")"); continue; }
    let body = r.body; if (s.type === "markdown" && r.body.length >= 199000) { /* body was capped; fine for a first pass */ }
    const links = s.type === "markdown" ? mdLinks(body) : htmlLinks(body, s.url, s.pattern);
    const fresh = []; const seenHere = new Set();
    for (const [title, u] of links) { const n = norm(u); if (known.has(n) || knownC.has(n) || seenHere.has(n) || !okCandidate(title, u)) continue; seenHere.add(n); fresh.push([title, u]); }
    rep.sources.push(s.name + ": " + links.length + " links read, " + fresh.length + " new, checking up to " + (s.limit || 30));
    await pool(fresh.slice(0, s.limit || 30), CONC, async ([title, u]) => {
      let final = u, m = { title: "", desc: "" }, lang = "en";
      if (!NOPROBE) { const p = await probe(u), c = classify(p); if (c.status !== "ok") return; final = p.final; m = c.m; lang = pageLang(p.body) || "en"; if (!LANGS[lang]) { rep.skipped.push(final + " (language: " + lang + ", only en, ar, de are allowed)"); return; } }
      found.push({
        id: "auto-" + slug(title) + "-" + crypto.createHash("sha1").update(final).digest("hex").slice(0, 4), title: title.slice(0, 110), provider: host(final), type: s.resourceType || "course",
        subject: s.subject, level: s.level || "intermediate", stage: s.stage || ["university"], description: m.desc || ("Found in " + s.name + "."), url: final, access: s.access || "varies",
        language: LANGS[lang], tags: (s.tags || []).concat("auto-discovered"), auto: true, source: s.name, found: today()
      });
    });
  }
  const merged = cands.concat(found.filter(f => !knownC.has(norm(f.url))));
  let added = [];
  if (AUTO) {
    const room = Math.max(0, MAXADD), subj = new Set(lib.subjects.map(x => x.id)), ids = new Set(lib.resources.map(r => r.id));
    for (const c of merged) {
      if (added.length >= room) break; if (!subj.has(c.subject) || ids.has(c.id) || known.has(norm(c.url))) continue;
      const { source, found: f, ...res } = c; lib.resources.push(res); ids.add(c.id); known.add(norm(c.url)); added.push(c);
      st[c.id] = { status: "ok", fails: 0, checked: today(), title: c.title };
    }
  }
  const addedIds = new Set(added.map(a => a.id));
  writeFile(F("candidates.json"), JSON.stringify(merged.filter(c => !addedIds.has(c.id)), null, 1));
  rep.added.push(...added);
  rep.candidates = merged.length - added.length;
}

// ---------- add from an inbox file
async function addInbox(file, lib, st, rep) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("#"));
  const known = new Set(lib.resources.map(r => norm(r.url))), subj = new Set(lib.subjects.map(s => s.id)), ids = new Set(lib.resources.map(r => r.id));
  for (const line of lines) {
    const [u, subject, level = "intermediate", type = "course", stage = "university", tags = ""] = line.split("|").map(x => x.trim());
    if (!/^https?:\/\//.test(u)) { rep.skipped.push(line + " (not an http/https URL)"); continue; }
    if (!subj.has(subject)) { rep.skipped.push(line + " (unknown subject '" + subject + "'; use one of: " + [...subj].join(", ") + ")"); continue; }
    if (known.has(norm(u))) { rep.skipped.push(u + " (already in the library)"); continue; }
    let final = u, m = { title: "", desc: "" }, lang = "en";
    if (!NOPROBE) { const p = await probe(u), c = classify(p); if (c.status !== "ok") { rep.skipped.push(u + " (" + (c.why || "unavailable") + ")"); continue; } final = p.final; m = c.m; lang = pageLang(p.body) || "en"; if (!LANGS[lang]) { rep.skipped.push(u + " (page language is " + lang + "; only en, ar, de are allowed)"); continue; } }
    const title = m.title || u; let id = slug(title) || "item"; while (ids.has(id)) id += "-" + Math.floor(Math.random() * 90 + 10);
    ids.add(id); known.add(norm(final));
    const res = { id, title, provider: host(final), type, subject, level, stage: stage.split(",").map(x => x.trim()), description: m.desc || title, url: final, access: "varies", language: LANGS[lang], tags: tags ? tags.split(",").map(x => x.trim()) : [] };
    lib.resources.push(res); st[id] = { status: "ok", fails: 0, checked: today(), title: m.title }; rep.added.push(res);
  }
}

// ---------- prune
function prune(lib, st, rep) {
  const dead = new Set(lib.resources.filter(r => st[r.id] && st[r.id].status === "dead").map(r => r.id)); if (!dead.size) return;
  const removed = readJSON(F("removed.json"), []); lib.resources.filter(r => dead.has(r.id)).forEach(r => removed.push({ ...r, removed: today(), why: st[r.id].why }));
  lib.resources = lib.resources.filter(r => !dead.has(r.id)); dead.forEach(i => delete st[i]);
  lib.pathways.forEach(p => p.steps = p.steps.filter(s => !dead.has(s[0])));
  const ex = readJSON(F("explore.json"), null); if (ex) { ex.sections.forEach(s => s.groups.forEach(g => g.ids = g.ids.filter(i => !dead.has(i)))); writeFile(F("explore.json"), JSON.stringify(ex)); }
  const cur = readJSON(F("curriculum.json"), null); if (cur) { cur.forEach(s => (s.grades || []).forEach(g => g.core.forEach(c => c.ids = c.ids.filter(i => !dead.has(i))))); writeFile(F("curriculum.json"), JSON.stringify(cur)); }
  writeFile(F("removed.json"), JSON.stringify(removed, null, 1)); rep.pruned = dead.size;
}

// ---------- main
(async () => {
  const lib = readJSON(F("library.json"), null); if (!lib) { console.error("Cannot read " + F("library.json")); process.exit(1); }
  const oss = readJSON(F("ossu.json"), { stages: [] }), st = readJSON(F("link-status.json"), {});
  const rep = { updated: [], moved: [], crossDomain: [], titleChanged: [], revived: [], wrongLang: [], added: [], skipped: [], sources: [], pruned: 0, candidates: 0 };
  let items = [];
  if (INBOX) await addInbox(INBOX, lib, st, rep);
  else if (DISC) await discover(lib, st, rep);
  if (!INBOX && !(DISC && has("--only-discover"))) { console.log("Checking links..."); items = await checkAll(lib, oss, st, rep); }
  if (PRUNE) prune(lib, st, rep);
  const dead = items.filter(i => st[i.id] && st[i.id].status === "dead"), unc = items.filter(i => st[i.id] && st[i.id].status === "uncertain");
  const L = [];
  L.push("# Link report (" + today() + ")", "", "Checked " + items.length + " links: " + (items.length - dead.length - unc.length) + " ok, " + unc.length + " uncertain, " + dead.length + " dead.", "");
  const sec = (t, a, f) => { if (a.length) { L.push("## " + t, ""); a.forEach(x => L.push("- " + f(x))); L.push(""); } };
  sec("Dead (hidden on the website)", dead, i => i.id + " | " + i.title + " | " + i.url + " | " + st[i.id].why);
  sec("Uncertain (still shown; check by hand)", unc, i => i.id + " | " + i.title + " | " + i.url + " | " + st[i.id].why);
  sec(FIX ? "URLs updated (permanent redirect, same site)" : "Moved (run with --fix to update)", FIX ? rep.updated : rep.moved, x => x.it.id + ": " + (x.from || x.it.url) + " -> " + (x.to));
  sec("Moved to a different domain (review by hand)", rep.crossDomain, x => x.it.id + ": " + x.it.url + " -> " + x.to);
  sec("Page title changed (content may have been replaced)", rep.titleChanged, x => x.it.id + ": \"" + x.from + "\" -> \"" + x.to + "\"");
  sec("Page language is not English, Arabic or German (review and remove)", rep.wrongLang, x => x.it.id + " | " + x.it.title + " | lang=" + x.lang + " | " + x.it.url);
  sec("Back online", rep.revived, i => i.id + " | " + i.title);
  sec("Discovery sources", rep.sources, x => x);
  sec("Added to the library", rep.added, r => r.id + " | " + r.title + " | " + r.url);
  sec("Skipped", rep.skipped, x => x);
  if (rep.pruned) L.push("Pruned " + rep.pruned + " dead resources (see data/removed.json).", "");
  if (DISC) L.push(rep.candidates + " candidates waiting in data/candidates.json for review.", "");
  const needWrite = FIX || PRUNE || rep.added.length;
  if (needWrite) writeLib(lib);
  writeStatus(st); writeFile(F("link-report.md"), L.join("\n") + "\n");
  console.log(L.join("\n"));
  if (DRY) console.log("(dry run: nothing was written)");
})();
