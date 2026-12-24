import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPrintableResearchHtml,
  escapeHtml,
  formatResearchReportAsText,
  tokenizeHighlightedText,
} from '../src/utils/researchExport.ts';
import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  normalizeItachiResearchSettings,
  type ResearchReport,
} from '../src/types/research.ts';

const SAMPLE_REPORT: ResearchReport = {
  id: 'res_test_1',
  topic: 'RTX 5080',
  category: 'Graphics Card',
  summary: 'The RTX 5080 launched in 2025 with 16 GB VRAM at $999 MSRP.',
  overview: 'Powered by the Blackwell architecture, RTX 5080 targets 4K gaming.\n\nLaunched January 2025.',
  highlights: ['16 GB GDDR7 memory', 'Blackwell architecture'],
  specifications: [
    { id: 'sp_1', group: 'Memory', name: 'VRAM', value: '16 GB GDDR7', sourceIds: ['src_1'] },
  ],
  history: [
    { id: 'h_1', date: '2025', title: 'Launch', description: 'Released globally.', sourceIds: ['src_1'] },
  ],
  keyFindings: [
    { id: 'f_1', label: 'MSRP', value: '$999', detail: 'Launch price confirmed.', highlight: true, sourceIds: ['src_1'] },
  ],
  importantFacts: [
    { id: 'if_1', label: 'Die', value: 'GB203', detail: 'TSMC 4N process.', sourceIds: ['src_1'] },
  ],
  statistics: [],
  importantDates: [],
  conclusions: ['Strong 4K performance per watt.'],
  warnings: ['Street pricing may exceed MSRP.'],
  sources: [
    {
      id: 'src_1',
      title: 'NVIDIA GeForce RTX 5080',
      url: 'https://www.nvidia.com/rtx-5080',
      domain: 'nvidia.com',
      snippet: 'Official RTX 5080 details.',
      verificationStatus: 'retrieved',
      relevance: 'high',
    },
  ],
  relatedTopics: ['RTX 5090', 'Blackwell'],
  images: [
    {
      id: 'img_1',
      url: 'https://upload.wikimedia.org/test.jpg',
      thumbnailUrl: 'https://upload.wikimedia.org/test_thumb.jpg',
      title: 'RTX 5080 Board',
      caption: 'Reference PCB photo',
      provider: 'Wikimedia Commons',
      attribution: 'Example Author',
      license: 'CC BY 4.0',
      sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
    },
  ],
  providerLabel: 'Wikipedia + Gemini',
  searchProvider: 'Wikipedia',
  aiProvider: 'Gemini',
  researchDepth: 'deep',
  createdAt: '2026-12-24T08:00:00.000Z',
};

test('escapeHtml neutralizes HTML and script injection payloads', () => {
  const escaped = escapeHtml(`<script>alert("xss")</script> & 'test'`);
  assert.equal(escaped.includes('<script>'), false);
  assert.match(escaped, /&lt;script&gt;/);
  assert.match(escaped, /&amp;/);
  assert.match(escaped, /&quot;/);
  assert.match(escaped, /&#39;/);
});

test('tokenizeHighlightedText highlights topic terms, years, and numeric metrics safely', () => {
  const tokens = tokenizeHighlightedText('The RTX 5080 launched in 2025 with 16 GB at $999.', 'RTX 5080');
  const highlighted = tokens.filter((t) => t.highlight).map((t) => t.text.trim());
  assert.ok(highlighted.some((t) => /RTX/i.test(t)));
  assert.ok(highlighted.some((t) => /5080/.test(t)));
  assert.ok(highlighted.some((t) => /2025/.test(t)));
  assert.ok(highlighted.some((t) => /999/.test(t)));
});

test('formatResearchReportAsText includes depth, conclusions, warnings, sources, and attributions', () => {
  const text = formatResearchReportAsText(SAMPLE_REPORT);
  assert.match(text, /# RTX 5080/);
  assert.match(text, /Depth: DEEP/);
  assert.match(text, /Strong 4K performance per watt/);
  assert.match(text, /Street pricing may exceed MSRP/);
  assert.match(text, /https:\/\/www\.nvidia\.com\/rtx-5080/);
  assert.match(text, /Example Author/);
});

test('buildPrintableResearchHtml escapes untrusted values and renders valid source links', () => {
  const evil: ResearchReport = {
    ...SAMPLE_REPORT,
    topic: '<img src=x onerror=alert(1)> NVIDIA',
    sources: [
      ...SAMPLE_REPORT.sources,
      {
        id: 'src_2',
        title: 'Bad link',
        url: 'javascript:alert(1)',
        domain: 'evil.local',
        snippet: 'Should not become anchor href.',
      },
    ],
  };
  const html = buildPrintableResearchHtml(evil);
  assert.equal(html.includes('<img src=x onerror=alert(1)>'), false);
  assert.equal(html.includes('href="javascript:'), false);
  assert.match(html, /href="https:\/\/www\.nvidia\.com\/rtx-5080"/);
});

test('normalizeItachiResearchSettings preserves researchModeEnabled and floatingIconEnabled', () => {
  assert.equal(DEFAULT_ITACHI_RESEARCH_SETTINGS.researchModeEnabled, true);
  assert.equal(DEFAULT_ITACHI_RESEARCH_SETTINGS.floatingIconEnabled, true);

  const disabled = normalizeItachiResearchSettings({
    researchModeEnabled: false,
    floatingIconEnabled: false,
  });
  assert.equal(disabled.researchModeEnabled, false);
  assert.equal(disabled.floatingIconEnabled, false);
});

test('Itachi Sharingan HUD components preserve accessibility, cancellation, and reduced motion', () => {
  const foldPath = path.resolve(process.cwd(), 'src/components/Research/SharinganFoldingButton.tsx');
  const foldSrc = fs.readFileSync(foldPath, 'utf8');
  assert.match(foldSrc, /Itachi Uchiha Sharingan/);
  assert.match(foldSrc, /aria-expanded=/);
  assert.match(foldSrc, /role="tooltip"/);

  const floatPath = path.resolve(process.cwd(), 'src/components/Research/FloatingSharinganIcon.tsx');
  const floatSrc = fs.readFileSync(floatPath, 'utf8');
  assert.match(floatSrc, /researchModeEnabled/);
  assert.match(floatSrc, /floatingIconEnabled/);
  assert.match(floatSrc, /onPointerMove/);
  assert.match(floatSrc, /prefers-reduced-motion/);

  const pagePath = path.resolve(process.cwd(), 'src/pages/Research/ItachiResearchPage.tsx');
  const pageSrc = fs.readFileSync(pagePath, 'utf8');
  assert.match(pageSrc, /AbortController/);
  assert.match(pageSrc, /handleStopResearch/);
  assert.match(pageSrc, /handleResumeResearch/);

  const winPath = path.resolve(process.cwd(), 'src/components/Research/ResearchWindow.tsx');
  const winSrc = fs.readFileSync(winPath, 'utf8');
  assert.match(winSrc, /Export PDF/);
  assert.match(winSrc, /Copy Findings/);
  assert.match(winSrc, /Source Explorer/);
  assert.match(winSrc, /Expand All/);
  assert.match(winSrc, /SharinganFoldingButton/);
});
