#!/usr/bin/env node
/**
 * x-daily 站点构建器
 * 读取 digests/daily-YYYY-MM-DD.md → 生成 index.html（归档）、YYYY-MM-DD.html（单日页）、rss.xml
 * 用法：node build.mjs
 * 无第三方依赖；GitHub Pages 从仓库根目录直接托管（.nojekyll 已就位）。
 */
import { readdirSync, readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE_URL = 'https://fumolan.github.io/x-daily/';
const SITE_TITLE = 'X 日报 · 每日关注信息源精选';
const SITE_DESC = '基于 X (Twitter) Following 时间线滚动采样的每日中文摘要：Agent 生产力方法、技术大佬观点、产品雷达、商业信号。';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 行内格式：转义 → 代码 → 链接 → 自动链接 → 加粗 */
function inline(raw) {
  let s = esc(raw);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  s = s.replace(/(https?:\/\/[^\s<>）」』）】]+[^\s<>）」』】.,;:!?！？，。；：])/g,
    '<a href="$1" target="_blank" rel="noopener">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
}

/** 极简 Markdown → HTML：h1-h3/hr/引用/有序无序列表（含 3 空格续行）/段落 */
function mdToHtml(md) {
  const lines = md.split(/\r?\n/);
  const out = [];
  let list = null; // { type: 'ol'|'ul', items: [html] }
  const closeList = () => {
    if (!list) return;
    out.push(list.type === 'ol'
      ? `<ol>${list.items.map((i) => `<li>${i}</li>`).join('')}</ol>`
      : `<ul>${list.items.map((i) => `<li>${i}</li>`).join('')}</ul>`);
    list = null;
  };
  let h2n = 0;
  for (let k = 0; k < lines.length; k++) {
    const line = lines[k];
    const t = line.trim();
    if (t === '') continue; // 空行只作分隔，列表是否闭合交给下一行判断
    const hm = t.match(/^(#{1,3})\s+(.*)$/);
    if (hm) {
      closeList();
      const level = hm[1].length;
      if (level === 2) h2n += 1;
      const id = level === 2 ? ` id="sec-${h2n}"` : '';
      out.push(`<h${level}${id}>${inline(hm[2])}</h${level}>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(t)) { closeList(); out.push('<hr>'); continue; }
    if (t.startsWith('>')) {
      closeList();
      const quote = [];
      while (k < lines.length && lines[k].trim().startsWith('>')) {
        const q = lines[k].trim().replace(/^>\s?/, '');
        if (q !== '') quote.push(q);
        k++;
      }
      k--; // 收回 for 里多加的一步
      out.push(`<blockquote>${quote.map(inline).join('<br>')}</blockquote>`);
      continue;
    }
    const om = t.match(/^(\d+)[.、]\s+(.*)$/);
    const um = /^[-*]\s+(.*)$/.exec(t);
    if (om || um) {
      const type = om ? 'ol' : 'ul';
      if (!list || list.type !== type) { closeList(); list = { type, items: [] }; }
      list.items.push(inline(om ? om[2] : um[1]));
      continue;
    }
    const indent = line.match(/^\s{2,}\S/);
    if (indent && list) { list.items[list.items.length - 1] += `<br>${inline(t)}`; continue; }
    closeList();
    // 段落：吞并紧随的普通行
    const para = [t];
    while (k + 1 < lines.length) {
      const nx = lines[k + 1].trim();
      if (nx === '' || /^(#{1,3}\s|>|(-{3,})|(\d+)[.、]\s|- )/.test(nx)) break;
      para.push(nx); k++;
    }
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  closeList();
  return out.join('\n');
}

const stripMd = (s) => s.replace(/[#>*`\-]/g, ' ').replace(/\s+/g, ' ').trim();
const excerpt = (md, n = 160) => {
  const body = md.split(/\r?\n/).filter((l) => !l.startsWith('#') && !l.startsWith('>') && l.trim() !== '-{3,}');
  const text = stripMd(body.join(' ')).replace(/^-{3,}\s*/, '');
  return text.slice(0, n) + (text.length > n ? '…' : '');
};

function pageShell({ title, desc, body, path }) {
  const canonical = BASE_URL + (path ?? '');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">` : ''}
<link rel="canonical" href="${canonical}">
<link rel="alternate" type="application/rss+xml" title="${esc(SITE_TITLE)}" href="${BASE_URL}rss.xml">
<style>
  :root { color-scheme: light dark;
    --bg:#faf9f6; --fg:#1c1c1e; --muted:#6e6e73; --card:#fff; --line:#e5e2dc;
    --accent:#0a84ff; --tag:#eef3f8; --tagfg:#3c5a78; }
  @media (prefers-color-scheme: dark) { :root {
    --bg:#101014; --fg:#e8e8ea; --muted:#98989f; --card:#1a1a20; --line:#2a2a31;
    --accent:#4aa3ff; --tag:#20242c; --tagfg:#9db8d2; } }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--fg);
    font:16px/1.75 -apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif; }
  main { max-width:760px; margin:0 auto; padding:48px 20px 80px; }
  a { color:var(--accent); text-decoration:none; } a:hover { text-decoration:underline; }
  .brand { font-size:13px; letter-spacing:.12em; color:var(--muted); text-transform:uppercase; }
  h1.site { font-size:clamp(26px,5vw,38px); margin:.2em 0 .1em; letter-spacing:.02em; }
  .desc { color:var(--muted); margin:0 0 8px; }
  article h1 { font-size:24px; margin:36px 0 8px; }
  article h2 { font-size:19px; margin:40px 0 4px; padding-top:18px; border-top:1px solid var(--line); }
  article h3 { font-size:17px; margin:24px 0 4px; }
  article p, article li { margin:8px 0; }
  article li { margin:12px 0; }
  blockquote { margin:14px 0; padding:10px 16px; border-left:3px solid var(--line); color:var(--muted); background:var(--card); border-radius:0 10px 10px 0; font-size:14.5px; }
  code { background:var(--tag); padding:.1em .4em; border-radius:6px; font-size:.9em; }
  hr { border:0; border-top:1px solid var(--line); margin:28px 0; }
  ol, ul { padding-left:1.4em; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin:14px 0 0; }
  .chip { font-size:12.5px; color:var(--tagfg); background:var(--tag); border-radius:999px; padding:4px 12px; }
  .chip a { color:inherit; }
  .cards { display:grid; gap:14px; margin-top:28px; }
  .card { display:block; background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px 20px; color:inherit; transition:transform .12s ease, border-color .12s ease; }
  .card:hover { text-decoration:none; transform:translateY(-2px); border-color:var(--accent); }
  .card .date { font-size:20px; font-weight:650; }
  .card .wd { color:var(--muted); font-size:13px; margin-left:8px; }
  .card p { color:var(--muted); font-size:13.5px; margin:8px 0 0; line-height:1.6; }
  .meta { color:var(--muted); font-size:13px; }
  footer { max-width:760px; margin:0 auto; padding:0 20px 60px; color:var(--muted); font-size:13px; }
  .nav { display:flex; justify-content:space-between; gap:12px; margin-top:44px; font-size:14px; }
</style>
</head>
<body>
<main>
  ${body}
</main>
<footer>
  <a href="${BASE_URL}">← 归档首页</a> ·
  <a href="${BASE_URL}rss.xml">RSS</a> ·
  数据来源：x.com Following 时间线采样 · 由 DeepSeek Harness 研究流水线生成 · ${esc(new Date().toISOString().slice(0, 16).replace('T', ' '))} UTC
</footer>
</body>
</html>`;
}

// ---------- 读取与解析 ----------
const digestsDir = join(import.meta.dirname, 'digests');
const files = readdirSync(digestsDir)
  .filter((f) => /^daily-\d{4}-\d{2}-\d{2}\.md$/.test(f))
  .sort(); // 升序：旧 → 新

const days = files.map((f) => {
  const md = readFileSync(join(digestsDir, f), 'utf8');
  const date = f.match(/(\d{4}-\d{2}-\d{2})/)[1];
  const d = new Date(date + 'T12:00:00+08:00');
  const weekday = WEEKDAYS[d.getUTCDay()];
  const title = (md.match(/^#\s+(.+)$/m) || [, `X 日报 ${date}`])[1].trim();
  const sections = [...md.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());
  return { file: f, md, date, weekday, title, sections, html: mdToHtml(md) };
});

// ---------- 单日页 ----------
for (const day of days) {
  const idx = days.indexOf(day);
  const prev = days[idx - 1];
  const next = days[idx + 1];
  const nav = `<div class="nav">
    <span>${prev ? `<a href="${prev.date}.html">← ${prev.date}</a>` : ''}</span>
    <span>${next ? `<a href="${next.date}.html">${next.date} →</a>` : ''}</span>
  </div>`;
  const toc = day.sections.length
    ? `<div class="chips">${day.sections.map((s, i) => `<span class="chip"><a href="#sec-${i + 1}">${esc(s)}</a></span>`).join('')}</div>`
    : '';
  const body = `
  <div class="brand">X DAILY DIGEST</div>
  <h1 class="site">${esc(day.title)}</h1>
  <p class="meta">${day.date} · ${esc(day.weekday)} · ${esc(BASE_URL)}</p>
  ${toc}
  <article>${day.html}</article>
  ${nav}`;
  writeFileSync(join(import.meta.dirname, `${day.date}.html`),
    pageShell({ title: day.title, desc: excerpt(day.md), body, path: `${day.date}.html` }));
}

// ---------- 归档首页 ----------
const latest = days[days.length - 1];
const cards = [...days].reverse().map((d) => `
  <a class="card" href="${d.date}.html">
    <div><span class="date">${d.date}</span><span class="wd">${esc(d.weekday)}</span></div>
    <p>${esc(excerpt(d.md, 120))}</p>
    <div class="chips">${d.sections.slice(0, 4).map((s) => `<span class="chip">${esc(s.slice(0, 18))}</span>`).join('')}</div>
  </a>`).join('');
const indexBody = `
  <div class="brand">X DAILY DIGEST</div>
  <h1 class="site">${esc(SITE_TITLE)}</h1>
  <p class="desc">${esc(SITE_DESC)}</p>
  <p class="meta">共 ${days.length} 期 · 最新：<a href="${latest.date}.html">${latest.date}（${esc(latest.weekday)}）</a></p>
  <div class="cards">${cards}</div>`;
writeFileSync(join(import.meta.dirname, 'index.html'),
  pageShell({ title: SITE_TITLE, desc: SITE_DESC, body: indexBody }));

// ---------- RSS ----------
const rssItems = [...days].reverse().map((d) => `  <item>
    <title>${esc(d.title)}</title>
    <link>${BASE_URL}${d.date}.html</link>
    <guid isPermaLink="true">${BASE_URL}${d.date}.html</guid>
    <pubDate>${new Date(d.date + 'T21:30:00+08:00').toUTCString()}</pubDate>
    <description>${esc(excerpt(d.md, 300))}</description>
  </item>`).join('\n');
writeFileSync(join(import.meta.dirname, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>${esc(SITE_TITLE)}</title>
  <link>${BASE_URL}</link>
  <description>${esc(SITE_DESC)}</description>
  <language>zh-CN</language>
${rssItems}
</channel></rss>
`);

console.log(`built: index.html, ${days.length} day pages (${days.map((d) => d.date).join(', ')}), rss.xml`);
