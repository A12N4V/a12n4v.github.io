#!/usr/bin/env node
// Turns articles/*.md into articles/<slug>/index.html and refreshes the list on
// the home page. No dependencies: run `node build.mjs`.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SITE_ROOT || dirname(fileURLToPath(import.meta.url)), DIR = join(ROOT, 'articles'), LOOKS = ['paper', 'night', 'retro'];
const MARK = '<!-- built by build.mjs from ';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
const fail = (file, why) => { throw new Error(`${file}: ${why}`); };

export function frontMatter(src, file = 'article') {
  const m = src.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) fail(file, 'must start with a front matter block between --- lines');
  const meta = {};
  for (const line of m[1].split('\n')) { const k = line.match(/^(\w+):\s*(.*?)\s*$/); if (k) meta[k[1]] = k[2].replace(/^(["'])(.*)\1$/, '$2'); }
  if (!meta.title) fail(file, 'needs a title');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date || '') || Number.isNaN(Date.parse(meta.date))) fail(file, 'needs a date like 2026-12-23');
  meta.look ||= 'paper'; if (!LOOKS.includes(meta.look)) fail(file, `look must be one of ${LOOKS.join(', ')}`);
  meta.draft = meta.draft === 'true'; return { meta, body: m[2] };
}

export function markdown(src) {
  const notes = {}, order = [], ids = {};
  src = src.replace(/^\[\^([^\]]+)\]:\s*(.+(?:\n {2,}.+)*)/gm, (_, k, v) => { notes[k] = v.replace(/\n\s+/g, ' '); return ''; });
  const inline = (s) => {
    const keep = [], hold = (h) => `\u0000${keep.push(h) - 1}\u0000`;
    s = s.replace(/(`+)(.+?)\1/g, (_, t, c) => hold(`<code>${esc(c.trim())}</code>`)).replace(/\\([\\`*_[\]()#+\-.!{}$|])/g, (_, c) => hold(esc(c)))
      .replace(/<(https?:[^>\s]+)>/g, (_, u) => hold(`<a href="${esc(u)}">${esc(u)}</a>`)).replace(/<\/?[a-zA-Z][^>]*>/g, hold);
    s = s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;');
    s = s.replace(/!\[([^\]]*)\]\((\S+?)\)/g, (_, a, u) => hold(`<img src="${esc(u)}" alt="${esc(a)}" loading="lazy" />`));
    s = s.replace(/\[\^([^\]]+)\]/g, (all, k) => { if (!notes[k]) return all; let i = order.indexOf(k), first = i < 0; if (first) i = order.push(k) - 1; return hold(`<sup><a href="#fn-${i + 1}"${first ? ` id="ref-${i + 1}"` : ''} aria-label="Note ${i + 1}">${i + 1}</a></sup>`); });
    s = s.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (_, t, u) => `${hold(`<a href="${esc(u)}">`)}${t}${hold('</a>')}`);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(\S(?:.*?\S)?)\*/g, '<em>$1</em>').replace(/(^|[^\w])_(\S(?:.*?\S)?)_(?!\w)/g, '$1<em>$2</em>').replace(/ {2,}\n/g, '<br />\n');
    for (let i = 0; i < 4; i++) s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[n]);
    return s;
  };
  const LI = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const list = (rows) => { // nested by indentation
    const base = rows[0].match(LI)[1].length, ord = /\d/.test(rows[0].match(LI)[2]), items = [];
    for (const r of rows) { const m = r.match(LI); if (m && m[1].length <= base) items.push([m[3]]); else items.at(-1).push(r); }
    const start = ord ? parseInt(rows[0].match(LI)[2], 10) : 1;
    return `<${ord ? 'ol' : 'ul'}${start !== 1 ? ` start="${start}"` : ''}>${items.map(([a, ...rest]) => { const i = rest.findIndex((r) => LI.test(r)), txt = [a, ...(i < 0 ? rest : rest.slice(0, i))].map((x) => x.trim()).join('\n'); return `<li>${inline(txt)}${i < 0 ? '' : list(rest.slice(i))}</li>`; }).join('')}</${ord ? 'ol' : 'ul'}>`;
  };
  const blocks = (lines) => {
    const out = []; let i = 0;
    while (i < lines.length) {
      const l = lines[i]; let m;
      if (!l.trim()) { i++; continue; }
      if ((m = l.match(/^(```+|~~~+)\s*([\w-]*)/))) { const buf = []; i++; while (i < lines.length && !lines[i].startsWith(m[1])) buf.push(lines[i++]); i++; out.push(`<pre tabindex="0"${m[2] ? ` data-lang="${m[2]}"` : ''}><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
      if ((m = l.match(/^:::\s*(note|wide)\s*$/))) { const buf = []; i++; while (i < lines.length && !/^:::\s*$/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<${m[1] === 'note' ? 'aside' : 'div'} class="${m[1]}">\n${blocks(buf)}\n</${m[1] === 'note' ? 'aside' : 'div'}>`); continue; }
      if ((m = l.match(/^(#{1,4})\s+(.+?)\s*#*$/))) { const n = Math.max(2, m[1].length), t = inline(m[2]); let id = slugify(t); ids[id] = (ids[id] || 0) + 1; if (ids[id] > 1) id += `-${ids[id]}`; out.push(`<h${n} id="${id}">${t}</h${n}>`); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr />'); i++; continue; }
      if (/^>/.test(l)) { const buf = []; while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^> ?/, '')); out.push(`<blockquote>\n${blocks(buf)}\n</blockquote>`); continue; }
      if ((m = l.match(/^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)(\{wide\})?\s*$/))) { out.push(`<figure${m[4] ? ' class="wide"' : ''}><img src="${esc(m[2])}" alt="${esc(m[1])}" loading="lazy" />${m[3] ? `<figcaption>${inline(m[3])}</figcaption>` : ''}</figure>`); i++; continue; }
      if (/^\|/.test(l) && /^\|?[\s:|-]+$/.test(lines[i + 1] || '')) {
        const cells = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim())), head = cells(l), rows = []; i += 2;
        while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
        out.push(`<div class="table" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
      }
      if (LI.test(l)) { const buf = []; while (i < lines.length && (LI.test(lines[i]) || /^\s{2,}\S/.test(lines[i]) || (!lines[i].trim() && (LI.test(lines[i + 1] || ''))))) { if (lines[i].trim()) buf.push(lines[i]); i++; } out.push(list(buf)); continue; }
      if (/^<\/?[a-zA-Z!]/.test(l) && !/^<https?:/.test(l)) { const buf = []; while (i < lines.length && lines[i].trim()) buf.push(lines[i++]); out.push(buf.join('\n')); continue; }
      const buf = [l]; i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|```|~~~|:::|\|)/.test(lines[i]) && !LI.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join('\n'))}</p>`);
    }
    return out.join('\n');
  };
  let html = blocks(src.replace(/\r\n/g, '\n').split('\n'));
  if (order.length) { let li = ''; for (let i = 0; i < order.length; i++) li += `<li id="fn-${i + 1}">${inline(notes[order[i]])} <a href="#ref-${i + 1}" aria-label="Back to the text">↩</a></li>`; html += `\n<section class="notes" aria-label="Notes"><ol>${li}</ol></section>`; }
  return html;
}

const nice = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const page = ({ meta, body, slug, file }) => `<!doctype html>
${MARK}articles/${file} -->
<html lang="${esc(meta.lang || 'en')}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${esc(meta.title)} · Arnav Sharma</title>
  <meta name="description" content="${esc(meta.summary || meta.title)}" />
  <link rel="canonical" href="https://a12n4v.github.io/articles/${slug}/" />
  <link rel="icon" href="/assets/img/icon.png" type="image/png" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(meta.title)}" />
  <meta property="og:description" content="${esc(meta.summary || meta.title)}" />
  <meta property="og:image" content="https://a12n4v.github.io${esc(meta.cover || '/assets/img/og.jpg')}" />
  <meta property="article:published_time" content="${meta.date}" />
  <link rel="stylesheet" href="/article.css" />
</head>
<body class="look-${meta.look}">
  <a class="skip" href="#text">Skip to content</a>
  <header class="top"><a href="/">A12N4V</a> <a href="/#articles">All articles</a></header>
  <main id="text">
    <article>
      <header class="head">
        <p class="meta">${meta.kind ? `${esc(meta.kind)} · ` : ''}<time datetime="${meta.date}">${nice(meta.date)}</time></p>
        <h1>${esc(meta.title)}</h1>
        ${meta.summary ? `<p class="sum">${esc(meta.summary)}</p>` : ''}
        ${meta.cover ? `<img class="cover" src="${esc(meta.cover)}" alt="${esc(meta.alt || '')}" />` : ''}
      </header>
      <div class="body">
${markdown(body)}
      </div>
    </article>
  </main>
  <footer class="end"><a href="/#articles">All articles</a> <a href="/#contact">Write to me</a></footer>
</body>
</html>
`;
const row = ({ meta, slug }) => `          <li class="file file--${meta.look}">
            <span class="file__ic" aria-hidden="true">${meta.cover ? `<img src="${esc(meta.cover)}" alt="" loading="lazy" />` : ''}</span>
            <div><h3><a href="${meta.link ? esc(meta.link) : `/articles/${slug}/`}">${esc(meta.title)}</a></h3>${meta.summary ? `<p>${esc(meta.summary)}</p>` : ''}</div>
            <p class="file__meta">${meta.kind ? `${esc(meta.kind)}<br />` : ''}<time datetime="${meta.date}">${nice(meta.date)}</time></p>
          </li>`;

function build() {
  const all = readdirSync(DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((file) => ({ file, slug: slugify(file.slice(0, -3)), ...frontMatter(readFileSync(join(DIR, file), 'utf8'), file) }));
  const live = all.filter((a) => !a.meta.draft).sort((a, b) => b.meta.date.localeCompare(a.meta.date)), pages = live.filter((a) => !a.meta.link);
  // clear pages this script made whose article is gone or a draft again
  for (const d of readdirSync(DIR, { withFileTypes: true })) { const f = join(DIR, d.name, 'index.html'); if (d.isDirectory() && !pages.some((a) => a.slug === d.name) && existsSync(f) && readFileSync(f, 'utf8').includes(MARK)) rmSync(f); }
  for (const a of pages) { mkdirSync(join(DIR, a.slug), { recursive: true }); writeFileSync(join(DIR, a.slug, 'index.html'), page(a)); }
  const home = join(ROOT, 'index.html'), src = readFileSync(home, 'utf8'), re = /(<!-- articles:start -->)[\s\S]*?(\n\s*<!-- articles:end -->)/;
  if (!re.test(src)) throw new Error('index.html: the articles:start and articles:end markers are missing');
  const list = `
      <div class="win">
        <div class="win__bar"><h2 id="articles-h">Articles</h2></div>
${live.length ? `        <ol class="files">\n${live.map(row).join('\n')}\n        </ol>` : '        <p class="win__none">Nothing published yet.</p>'}
        <p class="win__foot">${live.length} ${live.length === 1 ? 'item' : 'items'}</p>
      </div>`;
  writeFileSync(home, src.replace(re, (_, a, b) => a + list + b));
  console.log(`${live.length} published, ${all.length - live.length} draft`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) build();
