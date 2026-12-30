import { COMMIT, escapeHtml, getExcerpt } from './content.js';

const REPO = 'https://github.com/blackmath88/alchemy-frame/blob/';

export function sourceUrl(path, from, to) {
  const anchor = from ? `#L${from}${to && to !== from ? `-L${to}` : ''}` : '';
  return `${REPO}${COMMIT}/${path}${anchor}`;
}

export function sourceLink(path, from, to, label) {
  const range = from ? `:${from}${to !== from ? `–${to}` : ''}` : '';
  return `<a class="source-link" href="${sourceUrl(path, from, to)}" target="_blank" rel="noopener">${escapeHtml(label ?? path + range)}</a>`;
}

const indentOf = (line) => line.match(/^\s*/)[0].length;

// Stitches excerpts of one file into a single listing. Lines outside `focus` fold away, and gaps in the source stay visible.
export function renderListing(ids, { focus, lines: range, highlight = true, open = false } = {}) {
  const first = getExcerpt(ids[0]);
  const lines = new Map();
  const marked = new Set();
  for (const id of ids) {
    const ex = getExcerpt(id);
    ex.text.split('\n').forEach((text, i) => {
      const n = ex.lines[0] + i;
      if (!range || (n >= range[0] && n <= range[1])) lines.set(n, text);
    });
    ex.highlight.forEach((n) => marked.add(n));
  }
  const numbers = [...lines.keys()].sort((a, b) => a - b);
  const keep = new Set(focus ?? (range ? numbers : numbers.filter((n) => marked.has(n))));
  const baseOf = (list) => Math.min(...list.filter((n) => lines.get(n).trim()).map((n) => indentOf(lines.get(n))));
  const base = baseOf(numbers);
  const foldedBase = baseOf(numbers.filter((n) => keep.has(n)));
  const folded = numbers.some((n) => !keep.has(n));
  let previous = null;
  let previousKept = null;
  const rows = [];
  for (const n of numbers) {
    const text = lines.get(n);
    const kept = keep.has(n);
    if (previous !== null && n !== previous + 1) {
      rows.push(`<span class="code-gap when-open" data-gap="${n - previous - 1}">⋯</span>`);
    }
    if (kept && previousKept !== null && n !== previousKept + 1) {
      rows.push(`<span class="code-gap when-folded" data-gap="${n - previousKept - 1}">⋯</span>`);
    }
    const indent = Math.max(0, indentOf(text) - base);
    const foldedIndent = Math.max(0, indentOf(text) - foldedBase);
    rows.push(
      `<span class="code-line${kept ? '' : ' is-extra'}${highlight && kept && folded ? ' is-key' : ''}" style="--indent:${indent}ch;--folded-indent:${foldedIndent}ch"><span class="ln">${n}</span><span class="src">${escapeHtml(text.trim()) || ' '}</span></span>`
    );
    previous = n;
    if (kept) previousKept = n;
  }
  const from = numbers[0];
  const to = numbers.at(-1);
  return `
    <figure class="listing${open ? ' is-open' : ''}">
      <pre tabindex="-1"><code>${rows.join('')}</code></pre>
      <figcaption>
        ${sourceLink(first.path, from, to)}
        ${folded ? `<button type="button" class="fold-btn" data-action="toggle-fold" data-closed="All ${numbers.length} lines" aria-expanded="${open}">${open ? 'Fold' : `All ${numbers.length} lines`}</button>` : ''}
      </figcaption>
    </figure>`;
}

export function renderExcerpt(id) {
  const ex = getExcerpt(id);
  return `<div class="excerpt"><p class="excerpt-note">${escapeHtml(ex.caption)}</p>${renderListing([id])}</div>`;
}

// One listener for every listing on the page, so re-rendering never needs to rebind.
export function bindFolds(root) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="toggle-fold"]');
    if (!button) return;
    const open = button.closest('.listing').classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(open));
    button.dataset.closed ??= button.textContent;
    button.textContent = open ? 'Fold' : button.dataset.closed;
  });
}
