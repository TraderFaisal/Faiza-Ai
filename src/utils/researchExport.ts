import type { ResearchReport } from '../types/research.ts';

export interface HighlightToken {
  text: string;
  highlight: boolean;
}

export function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function safeHttpUrl(url: string): string | null {
  return /^https?:\/\//i.test(url) ? url : null;
}

/**
 * Safely splits prose into plain and crimson-highlighted tokens (topic words,
 * years, percentages, currency/unit metrics) without ever injecting raw HTML.
 */
export function tokenizeHighlightedText(text: string, topic: string): HighlightToken[] {
  const input = String(text || '');
  if (!input) return [];

  const topicWords = topic
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9\u0980-\u09FF-]/g, '').trim())
    .filter((w) => w.length >= 3)
    .slice(0, 5)
    .map(escapeRegExp);

  const patterns: string[] = [
    '\\b(?:19|20)\\d{2}\\b',
    '\\$?\\d+(?:[.,]\\d+)?\\s*(?:%|billion|million|trillion|GB|TB|MB|GHz|MHz|nm|mm\\^?2|W|TDP|km|ms)?\\b',
    ...topicWords,
  ];

  // Match meaningful multi-char metrics/years/topic terms; avoid highlighting bare 1-digit numbers
  const combined = new RegExp(`(${patterns.join('|')})`, 'gi');
  const tokens: HighlightToken[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = combined.exec(input)) !== null) {
    const seg = match[0];
    if (!seg || (/^\d$/.test(seg) && !topicWords.some((tw) => new RegExp(`^${tw}$`, 'i').test(seg)))) {
      continue;
    }
    if (match.index > lastIdx) {
      tokens.push({ text: input.slice(lastIdx, match.index), highlight: false });
    }
    tokens.push({ text: seg, highlight: true });
    lastIdx = match.index + seg.length;
  }

  if (lastIdx < input.length) {
    tokens.push({ text: input.slice(lastIdx), highlight: false });
  }

  return tokens.length > 0 ? tokens : [{ text: input, highlight: false }];
}

export function formatResearchReportAsText(report: ResearchReport): string {
  const lines: string[] = [];
  lines.push(`# ${report.topic}`);
  lines.push(
    `${report.category} | Depth: ${(report.researchDepth || 'standard').toUpperCase()} | Generated: ${new Date(report.createdAt).toLocaleString()}`
  );
  if (report.aiProvider || report.searchProvider) {
    lines.push(
      `Search: ${report.searchProvider || 'Web'} | AI: ${report.aiProvider || report.providerLabel}`
    );
  }
  lines.push('');
  lines.push(`## Summary`);
  lines.push(report.summary);
  lines.push('');
  lines.push(`## Overview`);
  lines.push(report.overview);

  if (report.highlights.length > 0) {
    lines.push('');
    lines.push('## Key Highlights');
    report.highlights.forEach((h) => lines.push(`- ${h}`));
  }

  if (report.keyFindings.length > 0) {
    lines.push('');
    lines.push('## Key Findings');
    report.keyFindings.forEach((f) => {
      lines.push(`- ${f.label}: ${f.value}${f.detail ? ` — ${f.detail}` : ''}`);
    });
  }

  if (report.importantFacts.length > 0) {
    lines.push('');
    lines.push('## Important Facts');
    report.importantFacts.forEach((f) => {
      lines.push(`- ${f.label}: ${f.value}${f.detail ? ` — ${f.detail}` : ''}`);
    });
  }

  if (report.specifications.length > 0) {
    lines.push('');
    lines.push('## Specifications');
    report.specifications.forEach((s) => {
      lines.push(`- [${s.group}] ${s.name}: ${s.value}`);
    });
  }

  if (report.history.length > 0 || report.importantDates.length > 0) {
    lines.push('');
    lines.push('## Timeline & Dates');
    [...report.history, ...report.importantDates].forEach((e) => {
      lines.push(`- ${e.date} — ${e.title}: ${e.description}`);
    });
  }

  if (report.conclusions && report.conclusions.length > 0) {
    lines.push('');
    lines.push('## Main Conclusions');
    report.conclusions.forEach((c) => lines.push(`- ${c}`));
  }

  if (report.warnings && report.warnings.length > 0) {
    lines.push('');
    lines.push('## Notes & Warnings');
    report.warnings.forEach((w) => lines.push(`- ${w}`));
  }

  if (report.sources.length > 0) {
    lines.push('');
    lines.push('## Sources & References');
    report.sources.forEach((s, idx) => {
      lines.push(`[${idx + 1}] ${s.title} (${s.domain}) — ${s.url}`);
    });
  }

  if (report.images.length > 0) {
    lines.push('');
    lines.push('## Image Attributions');
    report.images.forEach((img) => {
      lines.push(`- ${img.title} — ${img.attribution} (${img.provider}${img.license ? `, ${img.license}` : ''})`);
    });
  }

  return lines.join('\n');
}

export function buildPrintableResearchHtml(report: ResearchReport): string {
  const esc = escapeHtml;
  const created = new Date(report.createdAt).toLocaleString();

  const listItems = (items: string[]) =>
    items.map((item) => `<li>${esc(item)}</li>`).join('');

  const factCards = (facts: ResearchReport['keyFindings']) =>
    facts
      .map(
        (f) => `<div class="card">
          <div class="label">${esc(f.label)}</div>
          <div class="value">${esc(f.value)}</div>
          ${f.detail ? `<div class="detail">${esc(f.detail)}</div>` : ''}
        </div>`
      )
      .join('');

  const specRows = report.specifications
    .map(
      (s) => `<tr><td>${esc(s.group)}</td><td>${esc(s.name)}</td><td>${esc(s.value)}</td></tr>`
    )
    .join('');

  const sourceItems = report.sources
    .map((s, idx) => {
      const safe = safeHttpUrl(s.url);
      const link = safe ? `<a href="${esc(safe)}">${esc(safe)}</a>` : esc(s.url);
      return `<li><strong>[${idx + 1}] ${esc(s.title)}</strong> (${esc(s.domain)})${
        s.publishedAt ? ` · ${esc(s.publishedAt)}` : ''
      }<br/><span class="muted">${link}</span></li>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(report.topic)} — FAIZA Research Dossier</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #111; max-width: 820px; margin: 28px auto; padding: 0 20px; line-height: 1.55; }
    h1 { margin: 0 0 6px; font-size: 28px; color: #7f1d1d; }
    .meta { font-size: 12px; color: #555; margin-bottom: 18px; border-bottom: 2px solid #991b1b; padding-bottom: 10px; }
    h2 { font-size: 16px; color: #991b1b; margin: 22px 0 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .card { border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px 12px; break-inside: avoid; }
    .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: 0.04em; }
    .value { font-size: 15px; font-weight: 700; margin-top: 2px; }
    .detail { font-size: 12px; color: #333; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e5e7eb; }
    ul, ol { padding-left: 20px; margin: 6px 0; }
    li { margin-bottom: 6px; font-size: 13px; }
    .muted { font-size: 11px; color: #666; word-break: break-all; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <h1>${esc(report.topic)}</h1>
  <div class="meta">
    ${esc(report.category)} · Depth: ${esc((report.researchDepth || 'standard').toUpperCase())} · ${esc(created)}
    ${report.searchProvider ? ` · Search: ${esc(report.searchProvider)}` : ''}
    ${report.aiProvider ? ` · AI: ${esc(report.aiProvider)}` : ''}
  </div>
  <p><strong>${esc(report.summary)}</strong></p>
  <h2>Overview</h2>
  <p>${esc(report.overview).replace(/\n{2,}/g, '</p><p>')}</p>
  ${report.highlights.length > 0 ? `<h2>Highlights</h2><ul>${listItems(report.highlights)}</ul>` : ''}
  ${report.keyFindings.length > 0 ? `<h2>Key Findings</h2><div class="grid">${factCards(report.keyFindings)}</div>` : ''}
  ${report.importantFacts.length > 0 ? `<h2>Important Facts</h2><div class="grid">${factCards(report.importantFacts)}</div>` : ''}
  ${report.specifications.length > 0 ? `<h2>Specifications</h2><table><thead><tr><th>Group</th><th>Specification</th><th>Value</th></tr></thead><tbody>${specRows}</tbody></table>` : ''}
  ${report.conclusions && report.conclusions.length > 0 ? `<h2>Conclusions</h2><ul>${listItems(report.conclusions)}</ul>` : ''}
  ${report.warnings && report.warnings.length > 0 ? `<h2>Notes & Warnings</h2><ul>${listItems(report.warnings)}</ul>` : ''}
  ${report.sources.length > 0 ? `<h2>Sources & References</h2><ol>${sourceItems}</ol>` : ''}
</body>
</html>`;
}

/**
 * Triggers native browser Print-to-PDF via a hidden sandboxed iframe
 * (never relies on window.open, which is blocked in embedded iframes).
 */
export function exportResearchReportToPdf(report: ResearchReport): boolean {
  if (typeof document === 'undefined') return false;
  const html = buildPrintableResearchHtml(report);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 180);
  return true;
}
