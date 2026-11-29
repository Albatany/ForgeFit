// Builds 404.html and offline.html from the locale files, so their text stays in i18n like the app's.
import { readFileSync } from 'node:fs';

const tokens = readFileSync('src/styles/tokens.css', 'utf8').match(/:root \{[\s\S]*?\n\}/)[0];
const locales = { en: JSON.parse(readFileSync('src/i18n/locales/en.json', 'utf8')), id: JSON.parse(readFileSync('src/i18n/locales/id.json', 'utf8')) };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function staticPage(kind) {
  const pick = l => kind === '404' ? { title: l.notFound.title, text: l.notFound.text, action: l.notFound.home } : { title: l.offline.title, text: l.offline.text, action: l.common.retry };
  const en = pick(locales.en), id = pick(locales.id);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#121011"><title>${esc(en.title)} | ForgeFit</title>
<meta name="description" content="${esc(en.text)}"><link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<style>${tokens}
html,body{overflow-x:clip}body{margin:0;min-height:100dvh;display:grid;place-content:center;justify-items:center;gap:var(--space-4);padding:var(--space-8);text-align:center;background:var(--c-bg);color:var(--c-text);font-family:var(--font-body);line-height:var(--leading-body)}
img{width:168px;height:auto;image-rendering:pixelated}h1{margin:0;font-family:var(--font-display);font-size:var(--text-4xl);line-height:var(--leading-tight);text-wrap:balance}
p{margin:0;max-width:44ch;color:var(--c-text-muted);font-size:var(--text-lg)}a{display:inline-flex;align-items:center;min-height:var(--tap);padding:0 var(--space-5);border-radius:var(--radius-md);background:var(--c-accent);color:var(--c-on-accent);font-weight:var(--weight-semibold);text-decoration:none}
a:focus-visible{outline:2px solid var(--c-accent);outline-offset:3px}a:active{transform:scale(.98)}</style></head>
<body><img src="/mascot/forgefit-mascot-256.png" width="256" height="256" alt="ForgeFit mascot"><h1 data-k="title">${esc(en.title)}</h1><p data-k="text">${esc(en.text)}</p><a href="/" data-k="action">${esc(en.action)}</a>
<script>if((navigator.language||'').slice(0,2)==='id'){var t=${JSON.stringify(id)};document.documentElement.lang='id';document.title=t.title+' | ForgeFit';document.querySelectorAll('[data-k]').forEach(function(e){e.textContent=t[e.dataset.k]})}</script></body></html>`;
}
