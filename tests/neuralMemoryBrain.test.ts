import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NEURAL_CLUSTER_LIST,
  NEURAL_CLUSTERS,
  buildHologramBrainStructure,
  buildNeuralBrainGraph,
  computeFocusCameraForNode,
  mapMemoryToNeuralCluster,
  projectPoint3D,
  sculptBrainstemSample,
  sculptCerebellumSample,
  sculptCorticalSurfacePoint,
} from '../src/features/memory/neuralBrainModel.ts';
import type { MemoryItem } from '../src/types/faiza.ts';

function makeMemory(overrides: Partial<MemoryItem> & { id: string }): MemoryItem {
  return {
    title: `Memory ${overrides.id}`,
    memoryType: 'IMPORTANT_CONTEXT',
    memoryContent: 'Detailed factual context for FAIZA memory engine verification.',
    importance: 3,
    isPinned: false,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-02T12:00:00.000Z',
    ...overrides,
  };
}

test('Neural brain defines all 8 required visual clusters and maps DB categories accurately', () => {
  assert.equal(NEURAL_CLUSTER_LIST.length, 8);
  const labels = NEURAL_CLUSTER_LIST.map((c) => c.label);
  assert.deepEqual(labels, [
    'User Identity',
    'Preferences',
    'Personal Information',
    'Projects',
    'Conversations',
    'Important Facts',
    'Behavioral Instructions',
    'Other Memories',
  ]);

  assert.equal(mapMemoryToNeuralCluster('PROFILE'), 'USER_IDENTITY');
  assert.equal(mapMemoryToNeuralCluster('PREFERENCES'), 'PREFERENCES');
  assert.equal(mapMemoryToNeuralCluster('PERSONAL_INFO'), 'PERSONAL_INFO');
  assert.equal(mapMemoryToNeuralCluster('GOALS'), 'PERSONAL_INFO');
  assert.equal(mapMemoryToNeuralCluster('PROJECTS'), 'PROJECTS');
  assert.equal(mapMemoryToNeuralCluster('CONVERSATIONS'), 'CONVERSATIONS');
  assert.equal(mapMemoryToNeuralCluster('COMEDY'), 'CONVERSATIONS');
  assert.equal(mapMemoryToNeuralCluster('IMPORTANT_CONTEXT'), 'IMPORTANT_FACTS');
  assert.equal(mapMemoryToNeuralCluster('COMMUNICATION_STYLE'), 'BEHAVIORAL_INSTRUCTIONS');
  assert.equal(mapMemoryToNeuralCluster('UNKNOWN_CATEGORY'), 'OTHER_MEMORIES');

  const colors = new Set(NEURAL_CLUSTER_LIST.map((c) => c.color));
  assert.equal(colors.size, 8);
  assert.ok(NEURAL_CLUSTERS.PROJECTS.color.startsWith('#'));
});

test('buildNeuralBrainGraph produces exact 1-to-1 real nodes with zero fake nodes and valid edges', () => {
  const emptyGraph = buildNeuralBrainGraph([]);
  assert.equal(emptyGraph.nodes.length, 0);
  assert.equal(emptyGraph.edges.length, 0);

  const realMemories: MemoryItem[] = [
    makeMemory({
      id: 'm1',
      title: 'Faisal Identity',
      memoryType: 'PROFILE',
      memoryContent: 'Faisal leads the FAIZA AI platform engineering roadmap.',
      importance: 5,
      isPinned: true,
    }),
    makeMemory({
      id: 'm2',
      title: 'FAIZA Project Stack',
      memoryType: 'PROJECTS',
      memoryContent: 'FAIZA AI uses React, TypeScript, Express, and PostgreSQL roadmap.',
      importance: 4,
    }),
    makeMemory({
      id: 'm3',
      title: 'Dark Mode Preference',
      memoryType: 'PREFERENCES',
      memoryContent: 'Prefers futuristic dark obsidian cyan interfaces.',
      importance: 3,
    }),
    makeMemory({
      id: 'm4',
      title: 'Direct Reply Rule',
      memoryType: 'COMMUNICATION_STYLE',
      memoryContent: 'Always answer concisely in Bangla or English without fluff.',
      importance: 4,
    }),
  ];

  const g1 = buildNeuralBrainGraph(realMemories);
  const g2 = buildNeuralBrainGraph(realMemories);

  assert.equal(g1.nodes.length, realMemories.length);
  assert.deepEqual(
    g1.nodes.map((n) => n.id),
    realMemories.map((m) => m.id)
  );
  // Coordinates are deterministic across rebuilds
  assert.equal(g1.nodes[0].x, g2.nodes[0].x);
  assert.equal(g1.nodes[0].y, g2.nodes[0].y);
  assert.equal(g1.nodes[0].z, g2.nodes[0].z);
  // Shared keywords connect m1 and m2
  assert.ok(g1.neighborsById.m1.includes('m2'));
  assert.ok(g1.edges.length >= 2);
});

test('Hologram brain geometry, 3D projection, and focus camera math stay finite and valid', () => {
  const structure = buildHologramBrainStructure();
  assert.ok(structure.arcs.length >= 20);
  assert.ok(structure.particles.length >= 100);
  assert.ok(structure.lobeGlows.length >= 8);
  assert.ok(structure.ribbons.some((r) => r.kind === 'cortex'));
  assert.ok(structure.ribbons.some((r) => r.kind === 'cerebellum'));
  assert.ok(structure.ribbons.some((r) => r.kind === 'brainstem'));
  assert.ok(structure.ribbons.some((r) => r.kind === 'axon'));

  const graph = buildNeuralBrainGraph([
    makeMemory({ id: 'focus-1', memoryType: 'PROJECTS', title: 'Focus Target' }),
  ]);
  const node = graph.nodes[0];
  const pose = computeFocusCameraForNode(node, 1280);
  const projected = projectPoint3D({
    x: node.x,
    y: node.y,
    z: node.z,
    yaw: pose.yaw,
    pitch: pose.pitch,
    zoom: pose.zoom,
    panX: pose.panX,
    panY: pose.panY,
    width: 1280,
    height: 720,
  });

  assert.equal(projected.visible, true);
  assert.ok(Number.isFinite(projected.sx) && Number.isFinite(projected.sy));
  assert.ok(projected.sx > 0 && projected.sx < 1280);
  assert.ok(projected.sy > 0 && projected.sy < 720);
});

test('Anatomical 3D cortical sculpting maintains longitudinal fissure, bounded colors, and multi-lobe variation', () => {
  const leftFrontal = sculptCorticalSurfacePoint(-1, -0.45, 0.25, 0.85);
  const rightTemporal = sculptCorticalSurfacePoint(1, 0.85, -0.25, 0.15);
  const occipital = sculptCorticalSurfacePoint(-1, -0.35, 0.1, -0.92);

  // Longitudinal fissure separation
  assert.ok(leftFrontal.x <= -0.025);
  assert.ok(rightTemporal.x >= 0.025);
  assert.ok(occipital.x <= -0.025);

  for (const s of [leftFrontal, rightTemporal, occipital]) {
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z));
    assert.ok(s.r >= 0 && s.r <= 1 && s.g >= 0 && s.g <= 1 && s.b >= 0 && s.b <= 1);
    assert.ok(s.sulcus >= 0 && s.sulcus <= 1);
  }

  // Frontal lobe (cyan) vs Right Temporal (magenta) show distinct colorful channels
  const colorDiff =
    Math.abs(leftFrontal.r - rightTemporal.r) +
    Math.abs(leftFrontal.g - rightTemporal.g) +
    Math.abs(leftFrontal.b - rightTemporal.b);
  assert.ok(colorDiff > 0.25);

  const cerebLeft = sculptCerebellumSample(-1, -0.5, -0.3, -0.2);
  assert.ok(cerebLeft.y < -0.2 && cerebLeft.z < -0.2);
  assert.ok(cerebLeft.r >= 0 && cerebLeft.r <= 1);

  const stemMid = sculptBrainstemSample(1.1, 0.4);
  assert.ok(stemMid.y < -0.2 && Number.isFinite(stemMid.x) && Number.isFinite(stemMid.z));
});
