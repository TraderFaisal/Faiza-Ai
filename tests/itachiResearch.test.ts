import test from 'node:test';
import assert from 'node:assert/strict';
import { parseResearchCommand } from '../src/services/research/researchTrigger.ts';
import {
  sanitizeExternalImageUrl,
  dedupeAndNormalizeImages,
} from '../src/services/research/imageSearchService.ts';
import {
  buildGroundingSources,
  extractJsonObject,
  normalizeResearchReportPayload,
} from '../src/services/research/researchService.ts';
import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  getResearchThemePalette,
  normalizeItachiResearchSettings,
} from '../src/types/research.ts';

test('parseResearchCommand detects English, Bangla, and Banglish prompts without hijacking automation', () => {
  assert.equal(parseResearchCommand('Faiza, research NVIDIA.'), 'NVIDIA');
  assert.equal(parseResearchCommand('Faiza, tell me about Mr. Bean.'), 'Mr. Bean');
  assert.equal(parseResearchCommand('Research RTX 5080.'), 'RTX 5080');
  assert.equal(parseResearchCommand('Research Itachi Uchiha.'), 'Itachi Uchiha');
  assert.equal(parseResearchCommand('Hey Faiza deep research quantum computing please'), 'quantum computing');
  assert.equal(parseResearchCommand('NVIDIA নিয়ে রিসার্চ করো'), 'NVIDIA');
  assert.equal(parseResearchCommand('RTX 5080 niye research koro'), 'RTX 5080');

  // Non-research / automation commands must NOT trigger research window
  assert.equal(parseResearchCommand('open youtube and play shape of you'), null);
  assert.equal(parseResearchCommand('tell me about yourself'), null);
  assert.equal(parseResearchCommand('send message on whatsapp'), null);
  assert.equal(parseResearchCommand('how are you today?'), null);
});

test('sanitizeExternalImageUrl blocks unsafe protocols, credentials, and private hosts', () => {
  assert.equal(
    sanitizeExternalImageUrl('https://upload.wikimedia.org/wikipedia/commons/a/ab/Test.jpg'),
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Test.jpg'
  );
  assert.equal(sanitizeExternalImageUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalImageUrl('data:image/png;base64,abc'), null);
  assert.equal(sanitizeExternalImageUrl('http://127.0.0.1/secret.png'), null);
  assert.equal(sanitizeExternalImageUrl('http://localhost:3000/a.png'), null);
  assert.equal(sanitizeExternalImageUrl('http://169.254.169.254/latest/meta-data'), null);
  assert.equal(sanitizeExternalImageUrl('https://192.168.1.5/cam.jpg'), null);
  assert.equal(sanitizeExternalImageUrl('https://user:pass@example.com/a.jpg'), null);
});

test('dedupeAndNormalizeImages preserves honest provider attribution and removes duplicate URLs', () => {
  const merged = dedupeAndNormalizeImages(
    [
      [
        {
          id: '1',
          url: 'https://upload.wikimedia.org/a.jpg?w=800',
          thumbnailUrl: 'https://upload.wikimedia.org/a.jpg?w=400',
          title: 'NVIDIA HQ',
          caption: 'NVIDIA headquarters',
          provider: 'Wikipedia',
          attribution: 'Wikipedia contributors',
          sourcePageUrl: 'https://en.wikipedia.org/wiki/Nvidia',
        },
      ],
      [
        {
          id: '2',
          url: 'https://upload.wikimedia.org/a.jpg?w=1200',
          thumbnailUrl: 'https://upload.wikimedia.org/a.jpg?w=600',
          title: 'Duplicate NVIDIA HQ',
          caption: 'Duplicate',
          provider: 'Wikimedia Commons',
          attribution: 'Commons contributor',
          sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:a.jpg',
        },
        {
          id: '3',
          url: 'https://upload.wikimedia.org/b.jpg',
          thumbnailUrl: 'https://upload.wikimedia.org/b.jpg',
          title: 'GPU Die',
          caption: 'GPU chip',
          provider: 'Wikimedia Commons',
          attribution: 'Author X',
          license: 'CC BY-SA 4.0',
          sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:b.jpg',
        },
      ],
    ],
    6
  );

  assert.equal(merged.length, 2);
  assert.equal(merged[0].provider, 'Wikipedia');
  assert.equal(merged[1].provider, 'Wikimedia Commons');
  assert.equal(merged[1].license, 'CC BY-SA 4.0');
});

test('buildGroundingSources and normalizeResearchReportPayload link verified citations to facts', () => {
  const { sources, supportTexts } = buildGroundingSources({
    groundingChunks: [
      { web: { uri: 'https://www.nvidia.com/en-us/geforce/', title: 'NVIDIA GeForce' } },
      { web: { uri: 'http://127.0.0.1/bad', title: 'Blocked' } },
    ],
    groundingSupports: [
      {
        segment: { text: 'RTX 5080 features Blackwell architecture and 16GB GDDR7 memory.' },
        groundingChunkIndices: [0],
      },
    ],
  });

  assert.equal(sources.length, 1);
  assert.equal(sources[0].domain, 'nvidia.com');

  const parsed = extractJsonObject(`\`\`\`json
  {
    "category": "GPU Hardware",
    "summary": "Blackwell desktop graphics card.",
    "overview": "Detailed overview text.",
    "specifications": [{ "group": "Memory", "name": "VRAM", "value": "16GB GDDR7" }],
    "keyFindings": [{ "label": "Architecture", "value": "Blackwell", "detail": "Features Blackwell architecture and 16GB GDDR7 memory.", "highlight": true }],
    "importantFacts": [],
    "statistics": [],
    "history": [],
    "importantDates": [],
    "relatedTopics": ["RTX 5090", "Blackwell"]
  }
  \`\`\``);

  const report = normalizeResearchReportPayload({
    topic: 'RTX 5080',
    parsed,
    rawText: '',
    sources,
    supportTexts,
    images: [],
    providerLabel: 'Gemini Web Grounding',
  });

  assert.equal(report.category, 'GPU Hardware');
  assert.equal(report.specifications.length, 1);
  assert.deepEqual(report.keyFindings[0].sourceIds, ['src_1']);
  assert.equal(report.relatedTopics.length, 2);
});

test('normalizeItachiResearchSettings clamps bounds and supports all 3 themes', () => {
  const normalized = normalizeItachiResearchSettings({
    uiTheme: 'itachi_gold',
    opacity: 190,
    scale: 12,
    posX: -99,
    posY: 88,
    blur: 42,
    researchPanelOpacity: 10,
    animationIntensity: 'high',
    hudEffectsEnabled: false,
    reducedMotion: true,
    hasCharacterImage: false,
  });

  assert.equal(normalized.uiTheme, 'itachi_gold');
  assert.equal(normalized.opacity, 100);
  assert.equal(normalized.scale, 40);
  assert.equal(normalized.posX, -45);
  assert.equal(normalized.posY, 35);
  assert.equal(normalized.blur, 16);
  assert.equal(normalized.researchPanelOpacity, 45);
  assert.equal(normalized.animationIntensity, 'high');
  assert.equal(normalized.hudEffectsEnabled, false);
  assert.equal(normalized.reducedMotion, true);
  assert.equal(DEFAULT_ITACHI_RESEARCH_SETTINGS.hasCharacterImage, false);

  assert.equal(getResearchThemePalette('classic').label, 'Classic');
  assert.equal(getResearchThemePalette('itachi_gold').label, 'Itachi Gold');
  assert.equal(getResearchThemePalette('itachi_sharingan').label, 'Itachi Sharingan');
});
