// Shared utilities: HTML→Markdown, button injection, download, scroll helper

// ── HTML → Markdown ──────────────────────────────────────────────────────────

function htmlToMarkdown(html) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  return convertNode(wrapper).replace(/\n{3,}/g, '\n\n').trim();
}

function convertNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const tag = node.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style') return '';

  const inner = () => Array.from(node.childNodes).map(convertNode).join('');

  switch (tag) {
    case 'h1': return '\n\n# '   + inner().trim() + '\n\n';
    case 'h2': return '\n\n## '  + inner().trim() + '\n\n';
    case 'h3': return '\n\n### ' + inner().trim() + '\n\n';
    case 'h4': return '\n\n#### '+ inner().trim() + '\n\n';
    case 'h5': return '\n\n##### '+ inner().trim() + '\n\n';
    case 'h6': return '\n\n######'+ inner().trim() + '\n\n';
    case 'strong': case 'b': { const t = inner(); return t.trim() ? '**' + t + '**' : ''; }
    case 'em':     case 'i': { const t = inner(); return t.trim() ? '*'  + t + '*'  : ''; }
    case 'del':    case 's': return '~~' + inner() + '~~';
    case 'code':
      return node.closest('pre') ? node.textContent : '`' + node.textContent + '`';
    case 'pre': {
      const codeEl = node.querySelector('code');
      const lang = (codeEl?.className || '').match(/language-(\S+)/)?.[1] || '';
      const text = (codeEl || node).textContent.replace(/\n$/, '');
      return '\n\n```' + lang + '\n' + text + '\n```\n\n';
    }
    case 'a': {
      const href = node.getAttribute('href') || '';
      const text = inner();
      if (!href || href.startsWith('javascript')) return text;
      return '[' + text + '](' + href + ')';
    }
    case 'br': return '\n';
    case 'hr': return '\n\n---\n\n';
    case 'p':  return '\n\n' + inner() + '\n\n';
    case 'blockquote':
      return '\n\n' + inner().trim().split('\n').map(l => '> ' + l).join('\n') + '\n\n';
    case 'ul': return '\n\n' + listItems(node, false) + '\n\n';
    case 'ol': return '\n\n' + listItems(node, true)  + '\n\n';
    case 'li': return inner();
    case 'table': return '\n\n' + convertTable(node) + '\n\n';
    default: return inner();
  }
}

function listItems(listEl, ordered, depth = 0) {
  const pad = '  '.repeat(depth);
  return Array.from(listEl.children)
    .filter(el => el.tagName === 'LI')
    .map((li, i) => {
      const bullet = ordered ? (i + 1) + '. ' : '- ';
      const nested = li.querySelector(':scope > ul, :scope > ol');
      if (nested) {
        const clone = li.cloneNode(true);
        clone.querySelector('ul, ol')?.remove();
        const text = Array.from(clone.childNodes).map(convertNode).join('').trim();
        return pad + bullet + text + '\n' + listItems(nested, nested.tagName === 'OL', depth + 1);
      }
      return pad + bullet + Array.from(li.childNodes).map(convertNode).join('').trim();
    })
    .join('\n');
}

function convertTable(table) {
  const rows = Array.from(table.querySelectorAll('tr'));
  if (!rows.length) return '';
  const cells = tr => Array.from(tr.querySelectorAll('th, td'))
    .map(c => c.textContent.trim().replace(/\|/g, '\\|').replace(/\n/g, ' '));
  const all  = rows.map(cells);
  const cols = Math.max(...all.map(r => r.length));
  const pad  = row => { while (row.length < cols) row.push(''); return row; };
  const fmt  = row => '| ' + pad(row).join(' | ') + ' |';
  const sep  = fmt(Array(cols).fill('---'));
  return [fmt(all[0]), sep, ...all.slice(1).map(fmt)].join('\n');
}

// ── Build final markdown from turns ─────────────────────────────────────────

function turnsToMarkdown(turns, url, platform) {
  const lines = [`# ${platform} Shared Conversation\n\nSource: ${url}\n\n---\n`];
  for (const { role, html } of turns) {
    const label = role === 'human' ? '## Human' : `## ${platform}`;
    const body  = htmlToMarkdown(html).replace(/\n{3,}/g, '\n\n').trim();
    if (body) lines.push(`\n${label}\n\n${body}\n`);
  }
  return lines.join('\n').trim();
}

// ── Download helper ──────────────────────────────────────────────────────────

function downloadMarkdown(content, filename) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
}

// ── Scroll to load lazy content ──────────────────────────────────────────────

async function scrollToLoadAll() {
  let prev = 0;
  for (let i = 0; i < 15; i++) {
    const h = document.body.scrollHeight;
    if (h === prev) break;
    prev = h;
    window.scrollTo(0, h);
    await new Promise(r => setTimeout(r, 800));
  }
}

// ── Wait for selector via MutationObserver ───────────────────────────────────

function waitForElement(selector, callback, timeout = 20000) {
  if (document.querySelector(selector)) { callback(); return; }
  const start = Date.now();
  const obs = new MutationObserver(() => {
    if (document.querySelector(selector)) {
      obs.disconnect();
      callback();
    } else if (Date.now() - start > timeout) {
      obs.disconnect();
    }
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

// ── Floating download button ─────────────────────────────────────────────────

const DOWNLOAD_ICON = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
  <polyline points="7 10 12 15 17 10"/>
  <line x1="12" y1="15" x2="12" y2="3"/>
</svg>`;

function injectButton(platform, color, extractFn) {
  if (document.getElementById('chat2md-btn')) return;

  const btn = document.createElement('button');
  btn.id = 'chat2md-btn';
  btn.title = 'Download conversation as Markdown';
  btn.innerHTML = DOWNLOAD_ICON + ' <span>MD</span>';

  Object.assign(btn.style, {
    position:      'fixed',
    bottom:        '24px',
    right:         '24px',
    zIndex:        '2147483647',
    display:       'flex',
    alignItems:    'center',
    gap:           '6px',
    padding:       '9px 15px',
    background:    color,
    color:         '#fff',
    border:        'none',
    borderRadius:  '8px',
    fontSize:      '13px',
    fontWeight:    '600',
    fontFamily:    'system-ui, -apple-system, sans-serif',
    cursor:        'pointer',
    boxShadow:     '0 2px 10px rgba(0,0,0,0.25)',
    letterSpacing: '0.02em',
    transition:    'opacity 0.15s, transform 0.1s',
    lineHeight:    '1',
  });

  btn.addEventListener('mouseenter', () => { btn.style.opacity = '0.88'; btn.style.transform = 'translateY(-1px)'; });
  btn.addEventListener('mouseleave', () => { btn.style.opacity = '1';    btn.style.transform = 'translateY(0)'; });

  btn.addEventListener('click', async () => {
    btn.innerHTML = '⏳ <span>Loading…</span>';
    btn.disabled = true;
    btn.style.opacity = '0.7';
    try {
      await scrollToLoadAll();
      const { turns, url } = extractFn();
      if (!turns.length) throw new Error('No turns found');
      const markdown = turnsToMarkdown(turns, url, platform);
      const id = url.replace(/\/$/, '').split('/').pop().slice(0, 16);
      downloadMarkdown(markdown, `${platform.toLowerCase()}_share_${id}.md`);
      btn.innerHTML = '✓ <span>Saved!</span>';
      btn.style.opacity = '1';
      setTimeout(reset, 2500);
    } catch (e) {
      btn.innerHTML = '✗ <span>Error</span>';
      btn.style.opacity = '1';
      console.error('[chat2md]', e);
      setTimeout(reset, 2500);
    }

    function reset() {
      btn.innerHTML = DOWNLOAD_ICON + ' <span>MD</span>';
      btn.disabled = false;
    }
  });

  document.body.appendChild(btn);
}
