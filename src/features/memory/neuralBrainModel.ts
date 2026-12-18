import type { MemoryCategory, MemoryItem } from '../../types/faiza.ts';

export type NeuralClusterId =
  | 'USER_IDENTITY'
  | 'PREFERENCES'
  | 'PERSONAL_INFO'
  | 'PROJECTS'
  | 'CONVERSATIONS'
  | 'IMPORTANT_FACTS'
  | 'BEHAVIORAL_INSTRUCTIONS'
  | 'OTHER_MEMORIES';

export interface NeuralClusterDefinition {
  id: NeuralClusterId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  glowRgba: string;
  textClass: string;
  borderClass: string;
  bgSoftClass: string;
  defaultMemoryType: MemoryCategory;
  anchor: { x: number; y: number; z: number };
}

export const NEURAL_CLUSTERS: Record<NeuralClusterId, NeuralClusterDefinition> = {
  USER_IDENTITY: {
    id: 'USER_IDENTITY',
    label: 'User Identity',
    shortLabel: 'Identity',
    description: 'Name, persona, background, and core identity facts.',
    color: '#22D3EE', // Vivid Cyan
    glowRgba: 'rgba(34, 211, 238, 0.58)',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-400/45',
    bgSoftClass: 'bg-cyan-400/15',
    defaultMemoryType: 'PROFILE',
    anchor: { x: -0.34, y: 0.22, z: 0.6 },
  },
  PREFERENCES: {
    id: 'PREFERENCES',
    label: 'Preferences',
    shortLabel: 'Preferences',
    description: 'Personal tastes, workflow habits, and favorite tools.',
    color: '#3B82F6', // Electric Cobalt Blue
    glowRgba: 'rgba(59, 130, 246, 0.58)',
    textClass: 'text-blue-300',
    borderClass: 'border-blue-400/45',
    bgSoftClass: 'bg-blue-400/15',
    defaultMemoryType: 'PREFERENCES',
    anchor: { x: 0.36, y: 0.24, z: 0.56 },
  },
  PERSONAL_INFO: {
    id: 'PERSONAL_INFO',
    label: 'Personal Information',
    shortLabel: 'Personal',
    description: 'Personal goals, learning milestones, and life details.',
    color: '#A855F7', // Vivid Violet
    glowRgba: 'rgba(168, 85, 247, 0.58)',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400/45',
    bgSoftClass: 'bg-purple-400/15',
    defaultMemoryType: 'PERSONAL_INFO',
    anchor: { x: -0.56, y: -0.08, z: 0.14 },
  },
  PROJECTS: {
    id: 'PROJECTS',
    label: 'Projects',
    shortLabel: 'Projects',
    description: 'Active builds, engineering systems, and technical plans.',
    color: '#10B981', // Neon Emerald Green
    glowRgba: 'rgba(16, 185, 129, 0.58)',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/45',
    bgSoftClass: 'bg-emerald-400/15',
    defaultMemoryType: 'PROJECTS',
    anchor: { x: -0.36, y: 0.48, z: -0.16 },
  },
  CONVERSATIONS: {
    id: 'CONVERSATIONS',
    label: 'Conversations',
    shortLabel: 'Conversations',
    description: 'Memorable dialogue threads, callbacks, and shared humor.',
    color: '#EC4899', // Hot Magenta
    glowRgba: 'rgba(236, 72, 153, 0.58)',
    textClass: 'text-pink-300',
    borderClass: 'border-pink-400/45',
    bgSoftClass: 'bg-pink-400/15',
    defaultMemoryType: 'CONVERSATIONS',
    anchor: { x: 0.56, y: -0.08, z: 0.16 },
  },
  IMPORTANT_FACTS: {
    id: 'IMPORTANT_FACTS',
    label: 'Important Facts',
    shortLabel: 'Facts',
    description: 'Verified context, constraints, and key reference knowledge.',
    color: '#F59E0B', // Luminous Amber Gold
    glowRgba: 'rgba(245, 158, 11, 0.58)',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/45',
    bgSoftClass: 'bg-amber-400/15',
    defaultMemoryType: 'IMPORTANT_CONTEXT',
    anchor: { x: 0.36, y: 0.48, z: -0.16 },
  },
  BEHAVIORAL_INSTRUCTIONS: {
    id: 'BEHAVIORAL_INSTRUCTIONS',
    label: 'Behavioral Instructions',
    shortLabel: 'Behavior',
    description: 'Response style rules, tone directives, and assistant guidelines.',
    color: '#FB7185', // Coral Rose
    glowRgba: 'rgba(251, 113, 133, 0.58)',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/45',
    bgSoftClass: 'bg-rose-400/15',
    defaultMemoryType: 'COMMUNICATION_STYLE',
    anchor: { x: 0.0, y: 0.18, z: -0.68 },
  },
  OTHER_MEMORIES: {
    id: 'OTHER_MEMORIES',
    label: 'Other Memories',
    shortLabel: 'Other',
    description: 'Additional stored notes and uncategorized context.',
    color: '#2DD4BF', // Aqua Mint
    glowRgba: 'rgba(45, 212, 191, 0.58)',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-400/45',
    bgSoftClass: 'bg-teal-400/15',
    defaultMemoryType: 'OTHER_MEMORIES',
    anchor: { x: 0.0, y: -0.34, z: -0.44 },
  },
};

export const NEURAL_CLUSTER_LIST: NeuralClusterDefinition[] = [
  NEURAL_CLUSTERS.USER_IDENTITY,
  NEURAL_CLUSTERS.PREFERENCES,
  NEURAL_CLUSTERS.PERSONAL_INFO,
  NEURAL_CLUSTERS.PROJECTS,
  NEURAL_CLUSTERS.CONVERSATIONS,
  NEURAL_CLUSTERS.IMPORTANT_FACTS,
  NEURAL_CLUSTERS.BEHAVIORAL_INSTRUCTIONS,
  NEURAL_CLUSTERS.OTHER_MEMORIES,
];

export const MEMORY_FORM_CATEGORY_OPTIONS: Array<{ value: MemoryCategory; label: string }> = [
  { value: 'PROFILE', label: 'User Identity' },
  { value: 'PREFERENCES', label: 'Preferences' },
  { value: 'PERSONAL_INFO', label: 'Personal Information' },
  { value: 'PROJECTS', label: 'Projects' },
  { value: 'CONVERSATIONS', label: 'Conversations' },
  { value: 'IMPORTANT_CONTEXT', label: 'Important Facts' },
  { value: 'COMMUNICATION_STYLE', label: 'Behavioral Instructions' },
  { value: 'GOALS', label: 'Personal Goals' },
  { value: 'INTERESTS', label: 'Interests' },
  { value: 'LEARNING_PROGRESS', label: 'Learning Progress' },
  { value: 'COMEDY', label: 'Conversation Humor' },
  { value: 'OTHER_MEMORIES', label: 'Other Memories' },
];

export function mapMemoryToNeuralCluster(memoryType: string): NeuralClusterId {
  const key = (memoryType || '').trim().toUpperCase();
  if (key === 'PROFILE' || key === 'USER_IDENTITY') return 'USER_IDENTITY';
  if (key === 'PREFERENCES' || key === 'INTERESTS') return 'PREFERENCES';
  if (key === 'PERSONAL_INFO' || key === 'GOALS' || key === 'LEARNING_PROGRESS') {
    return 'PERSONAL_INFO';
  }
  if (key === 'PROJECTS') return 'PROJECTS';
  if (key === 'CONVERSATIONS' || key === 'COMEDY') return 'CONVERSATIONS';
  if (key === 'IMPORTANT_CONTEXT' || key === 'IMPORTANT_FACTS') return 'IMPORTANT_FACTS';
  if (key === 'COMMUNICATION_STYLE' || key === 'BEHAVIORAL_INSTRUCTIONS') {
    return 'BEHAVIORAL_INSTRUCTIONS';
  }
  return 'OTHER_MEMORIES';
}

export function formatRawCategoryLabel(memoryType: string): string {
  const match = MEMORY_FORM_CATEGORY_OPTIONS.find((opt) => opt.value === memoryType);
  if (match) return match.label;
  return NEURAL_CLUSTERS[mapMemoryToNeuralCluster(memoryType)].label;
}

export interface NeuralMemoryNode {
  id: string;
  memory: MemoryItem;
  clusterId: NeuralClusterId;
  cluster: NeuralClusterDefinition;
  x: number;
  y: number;
  z: number;
  radius: number;
  phase: number;
}

export interface NeuralEdge {
  id: string;
  fromId: string;
  toId: string;
  strength: number;
  sameCluster: boolean;
  pulseOffset: number;
}

export interface NeuralBrainGraph {
  nodes: NeuralMemoryNode[];
  edges: NeuralEdge[];
  nodeMap: Record<string, NeuralMemoryNode>;
  neighborsById: Record<string, string[]>;
}

export interface HologramPoint3D {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

export interface HologramRibbon {
  points: HologramPoint3D[];
  color: string;
  kind: 'cortex' | 'cerebellum' | 'brainstem' | 'axon';
  width: number;
  phase: number;
}

export interface HologramLobeGlow {
  x: number;
  y: number;
  z: number;
  radius: number;
  color: string;
  intensity: number;
}

export interface HologramBrainPoint {
  x: number;
  y: number;
  z: number;
  color: string;
  hemisphere: 'left' | 'right' | 'core';
  phase: number;
}

export interface HologramBrainStructure {
  arcs: Array<Array<{ x: number; y: number; z: number }>>;
  ribbons: HologramRibbon[];
  lobeGlows: HologramLobeGlow[];
  particles: HologramBrainPoint[];
}

function hashString32(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededFloat(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function clampToBrainEnvelope(x: number, y: number, z: number): { x: number; y: number; z: number } {
  const rx = 0.72;
  const ry = 0.58;
  const rz = 0.88;
  const norm = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  if (norm <= 1) return { x, y, z };
  const scale = 0.96 / norm;
  return { x: x * scale, y: y * scale, z: z * scale };
}

function extractTokens(memory: MemoryItem): Set<string> {
  const raw = `${memory.title} ${memory.memoryContent}`.toLowerCase();
  const parts = raw.split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 4);
  return new Set(parts.slice(0, 24));
}

export function buildNeuralBrainGraph(memories: MemoryItem[]): NeuralBrainGraph {
  const clusterCounts: Record<NeuralClusterId, number> = {
    USER_IDENTITY: 0,
    PREFERENCES: 0,
    PERSONAL_INFO: 0,
    PROJECTS: 0,
    CONVERSATIONS: 0,
    IMPORTANT_FACTS: 0,
    BEHAVIORAL_INSTRUCTIONS: 0,
    OTHER_MEMORIES: 0,
  };

  const nodes: NeuralMemoryNode[] = memories.map((memory) => {
    const clusterId = mapMemoryToNeuralCluster(memory.memoryType);
    const cluster = NEURAL_CLUSTERS[clusterId];
    const indexInCluster = clusterCounts[clusterId]++;
    const seed = hashString32(memory.id || `${memory.title}:${memory.createdAt}`);

    const angle = indexInCluster * 2.3999632 + seededFloat(seed, 1) * 0.45;
    const radial = 0.08 + Math.min(0.28, Math.sqrt(indexInCluster + 1) * 0.078);
    const elev = (seededFloat(seed, 2) - 0.5) * 0.24;

    const rawPos = clampToBrainEnvelope(
      cluster.anchor.x + Math.cos(angle) * radial,
      cluster.anchor.y + elev,
      cluster.anchor.z + Math.sin(angle) * radial
    );

    let finalX = rawPos.x;
    if (
      clusterId !== 'BEHAVIORAL_INSTRUCTIONS' &&
      clusterId !== 'OTHER_MEMORIES' &&
      Math.abs(finalX) < 0.09
    ) {
      finalX = cluster.anchor.x >= 0 ? 0.11 : -0.11;
    }

    const importanceBoost = Math.max(1, Math.min(5, memory.importance || 3));
    const baseRadius = 5.2 + importanceBoost * 0.9 + (memory.isPinned ? 1.6 : 0);

    return {
      id: memory.id,
      memory,
      clusterId,
      cluster,
      x: finalX,
      y: rawPos.y,
      z: rawPos.z,
      radius: baseRadius,
      phase: seededFloat(seed, 3) * Math.PI * 2,
    };
  });

  const minSep = 0.16;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq > 0.00001 && distSq < minSep * minSep) {
          const dist = Math.sqrt(distSq);
          const push = (minSep - dist) * 0.45;
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const clampedA = clampToBrainEnvelope(a.x - nx * push, a.y - ny * push, a.z - nz * push);
          const clampedB = clampToBrainEnvelope(b.x + nx * push, b.y + ny * push, b.z + nz * push);
          a.x = clampedA.x;
          a.y = clampedA.y;
          a.z = clampedA.z;
          b.x = clampedB.x;
          b.y = clampedB.y;
          b.z = clampedB.z;
        }
      }
    }
  }

  const nodeMap: Record<string, NeuralMemoryNode> = {};
  const neighborsById: Record<string, string[]> = {};
  const tokenMap = new Map<string, Set<string>>();

  for (const node of nodes) {
    nodeMap[node.id] = node;
    neighborsById[node.id] = [];
    tokenMap.set(node.id, extractTokens(node.memory));
  }

  const edges: NeuralEdge[] = [];
  const edgeKeys = new Set<string>();
  const degreeCount: Record<string, number> = {};

  const addEdge = (a: NeuralMemoryNode, b: NeuralMemoryNode, strength: number, sameCluster: boolean) => {
    if (a.id === b.id) return;
    const key = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`;
    if (edgeKeys.has(key)) return;
    if ((degreeCount[a.id] || 0) >= 4 || (degreeCount[b.id] || 0) >= 4) return;
    edgeKeys.add(key);
    degreeCount[a.id] = (degreeCount[a.id] || 0) + 1;
    degreeCount[b.id] = (degreeCount[b.id] || 0) + 1;
    neighborsById[a.id].push(b.id);
    neighborsById[b.id].push(a.id);
    const seed = hashString32(key);
    edges.push({
      id: key,
      fromId: a.id,
      toId: b.id,
      strength,
      sameCluster,
      pulseOffset: seededFloat(seed, 7),
    });
  };

  for (const cluster of NEURAL_CLUSTER_LIST) {
    const group = nodes.filter((n) => n.clusterId === cluster.id);
    for (let i = 0; i < group.length; i++) {
      if (i + 1 < group.length) {
        addEdge(group[i], group[i + 1], 0.85, true);
      }
      if (i + 2 < group.length && group.length <= 24) {
        addEdge(group[i], group[i + 2], 0.55, true);
      }
    }
  }

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const tokensA = tokenMap.get(a.id)!;
    let bestCross: { node: NeuralMemoryNode; score: number } | null = null;

    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      if (a.clusterId === b.clusterId) continue;
      const tokensB = tokenMap.get(b.id)!;
      let overlap = 0;
      for (const tok of tokensA) {
        if (tokensB.has(tok)) overlap++;
      }
      if (overlap > 0 && (!bestCross || overlap > bestCross.score)) {
        bestCross = { node: b, score: overlap };
      }
    }

    if (bestCross) {
      addEdge(a, bestCross.node, Math.min(1, 0.5 + bestCross.score * 0.2), false);
    } else if ((degreeCount[a.id] || 0) === 0 && nodes.length > 1) {
      let nearest: NeuralMemoryNode | null = null;
      let minD = Infinity;
      for (const b of nodes) {
        if (b.id === a.id) continue;
        const d = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.z - a.z) ** 2;
        if (d < minD) {
          minD = d;
          nearest = b;
        }
      }
      if (nearest) addEdge(a, nearest, 0.45, false);
    }
  }

  return { nodes, edges, nodeMap, neighborsById };
}

/**
 * Anatomically sculpted 3D cortex point on Left (-1) or Right (+1) hemisphere.
 * Models frontal pole taper, parietal crown dome, temporal lobe lateral bulge,
 * Sylvian fissure crease, occipital overhang, and organic gyri/sulci folds.
 */
function sculptBrainPoint(
  hemiSign: -1 | 1,
  u: number, // 0.12 (inferior medial/lateral base) -> Math.PI (top longitudinal fissure edge)
  v: number // -Math.PI/2 (occipital pole) -> +Math.PI/2 (frontal pole)
): HologramPoint3D {
  const sinU = Math.sin(u);
  const cosU = Math.cos(u);
  const sinV = Math.sin(v);
  const cosV = Math.cos(v);

  // Gyri / sulci cortical surface relief
  const gyrusWave =
    0.042 * Math.sin(u * 7.5 + v * 5.2) * Math.cos(v * 6.4 - u * 2.1) +
    0.022 * Math.cos(u * 12.0 - v * 9.0);
  const foldScale = 1 + gyrusWave;

  // Temporal lobe lateral & downward swell around mid-lower cortex
  const temporalMask = Math.exp(-((v - 0.08) ** 2) * 3.4) * Math.exp(-((cosU + 0.35) ** 2) * 3.2);
  // Sylvian fissure inward groove just above temporal lobe
  const sylvianGroove = Math.exp(-((v - 0.22) ** 2) * 4.5) * Math.exp(-((cosU + 0.05) ** 2) * 14.0) * 0.085;

  // Frontal taper & occipital overhang shaping
  const frontalTaper = sinV > 0 ? 1 - sinV * 0.16 : 1;
  const xBase = (0.042 + (0.66 * sinU * cosV * frontalTaper + temporalMask * 0.16 - sylvianGroove)) * foldScale;
  const x = hemiSign * Math.max(0.035, xBase);

  // Anterior-posterior length: frontal extends to +0.94, occipital to -0.92
  const z = (sinV * 0.93 * (0.42 + 0.58 * sinU) + temporalMask * 0.08) * (1 + gyrusWave * 0.45);

  // Superior parietal arch + orbital underside lift + slight posterior occipital lift (making room for cerebellum)
  const orbitalFloorLift = sinV > 0.25 && cosU < 0 ? Math.abs(cosU) * (sinV - 0.25) * 0.28 : 0;
  const occipitalCutout = sinV < -0.25 && cosU < -0.1 ? Math.abs(cosU) * (-sinV - 0.25) * 0.26 : 0;
  const y =
    ((cosU * 0.61 + 0.08 + orbitalFloorLift + occipitalCutout - temporalMask * 0.12) *
      (0.58 + 0.42 * cosV)) *
    foldScale;

  // Approximate unit outward normal
  const nLen = Math.hypot(x, y * 1.15, z * 0.85) || 1;
  return {
    x,
    y,
    z,
    nx: x / nLen,
    ny: (y * 1.15) / nLen,
    nz: (z * 0.85) / nLen,
  };
}

function colorForBrainRegion(pt: { x: number; y: number; z: number }): string {
  if (pt.z > 0.38) return pt.x < 0 ? '#22D3EE' : '#3B82F6'; // Frontal Lobe: Cyan / Electric Blue
  if (pt.y > 0.22 && pt.z > -0.35) return pt.x < 0 ? '#10B981' : '#F59E0B'; // Parietal: Emerald / Gold
  if (pt.y <= 0.15 && Math.abs(pt.x) > 0.34 && pt.z > -0.28) {
    return pt.x < 0 ? '#A855F7' : '#EC4899'; // Temporal Lobes: Violet / Magenta
  }
  if (pt.z <= -0.35) return '#FB7185'; // Occipital: Coral-Rose / Sunset Violet
  return '#2DD4BF'; // Central cortex: Aqua Mint
}

export function buildHologramBrainStructure(): HologramBrainStructure {
  const arcs: Array<Array<{ x: number; y: number; z: number }>> = [];
  const ribbons: HologramRibbon[] = [];
  const particles: HologramBrainPoint[] = [];

  // 1. Volumetric multi-color anatomical lobe radiance anchors
  const lobeGlows: HologramLobeGlow[] = [
    { x: -0.36, y: 0.20, z: 0.56, radius: 0.46, color: '#22D3EE', intensity: 0.28 }, // L Frontal Cyan
    { x: 0.36, y: 0.20, z: 0.56, radius: 0.46, color: '#3B82F6', intensity: 0.28 }, // R Frontal Electric Blue
    { x: -0.36, y: 0.44, z: -0.14, radius: 0.44, color: '#10B981', intensity: 0.24 }, // L Parietal Emerald
    { x: 0.36, y: 0.44, z: -0.14, radius: 0.44, color: '#F59E0B', intensity: 0.23 }, // R Parietal Gold
    { x: -0.52, y: -0.06, z: 0.10, radius: 0.40, color: '#A855F7', intensity: 0.26 }, // L Temporal Violet
    { x: 0.52, y: -0.06, z: 0.10, radius: 0.40, color: '#EC4899', intensity: 0.26 }, // R Temporal Magenta
    { x: 0.0, y: 0.12, z: -0.62, radius: 0.45, color: '#FB7185', intensity: 0.24 }, // Occipital Coral-Rose
    { x: 0.0, y: -0.40, z: -0.46, radius: 0.34, color: '#F43F5E', intensity: 0.22 }, // Cerebellum Rose
    { x: 0.0, y: 0.04, z: 0.02, radius: 0.38, color: '#8B5CF6', intensity: 0.26 }, // Limbic Core Violet
  ];

  // 2. Sculpted organic Cortical Gyri Ribbons across both hemispheres
  for (const hemi of [-1, 1] as const) {
    const hemisphereName = hemi === -1 ? 'left' : 'right';

    // Longitudinal meandering cortical fold ribbons (20 organic gyri trails per hemisphere)
    for (let g = 0; g < 20; g++) {
      const seed = 300 + g + (hemi === 1 ? 500 : 0);
      const uBase = 0.22 + (g / 19) * 2.45;
      const pts: HologramPoint3D[] = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const v = -Math.PI * 0.47 + t * Math.PI * 0.94;
        // Organic winding wave across cortex surface
        const uOffset = Math.sin(t * Math.PI * 3.5 + g * 1.15) * 0.14 + Math.cos(t * 7.2 + g) * 0.06;
        const u = Math.max(0.14, Math.min(Math.PI - 0.14, uBase + uOffset));
        pts.push(sculptBrainPoint(hemi, u, v));
      }
      const midPt = pts[Math.floor(pts.length / 2)];
      const color = colorForBrainRegion(midPt);
      ribbons.push({
        points: pts,
        color,
        kind: 'cortex',
        width: 1.05 + (g % 3 === 0 ? 0.4 : 0),
        phase: seededFloat(seed, 5) * Math.PI * 2,
      });
      arcs.push(pts.map(({ x, y, z }) => ({ x, y, z })));
    }

    // Coronal meandering sulcus contours (11 transverse anatomical folds per hemisphere)
    for (let c = 0; c < 11; c++) {
      const seed = 800 + c + (hemi === 1 ? 500 : 0);
      const vBase = -Math.PI * 0.42 + (c / 10) * Math.PI * 0.84;
      const pts: HologramPoint3D[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const u = 0.2 + t * (Math.PI - 0.34);
        const v = Math.max(
          -Math.PI * 0.48,
          Math.min(Math.PI * 0.48, vBase + Math.sin(t * Math.PI * 3 + c) * 0.11)
        );
        pts.push(sculptBrainPoint(hemi, u, v));
      }
      const midPt = pts[Math.floor(pts.length / 2)];
      ribbons.push({
        points: pts,
        color: colorForBrainRegion(midPt),
        kind: 'cortex',
        width: 0.95,
        phase: seededFloat(seed, 9) * Math.PI * 2,
      });
      arcs.push(pts.map(({ x, y, z }) => ({ x, y, z })));
    }

    // Dense colorful cortical shimmer particles on brain surface
    for (let p = 0; p < 72; p++) {
      const s = p + (hemi === 1 ? 1000 : 2000);
      const u = 0.22 + seededFloat(s, 11) * (Math.PI - 0.4);
      const v = -Math.PI * 0.46 + seededFloat(s, 13) * (Math.PI * 0.92);
      const pt = sculptBrainPoint(hemi, u, v);
      particles.push({
        x: pt.x,
        y: pt.y,
        z: pt.z,
        color: colorForBrainRegion(pt),
        hemisphere: hemisphereName,
        phase: seededFloat(s, 17) * Math.PI * 2,
      });
    }
  }

  // 3. Detailed Ribbed Cerebellum (paired hemispheres tucked under occipital lobe)
  for (const hemi of [-1, 1] as const) {
    for (let row = 0; row < 7; row++) {
      const rowNorm = row / 6;
      const y = -0.26 - rowNorm * 0.30;
      const pts: HologramPoint3D[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const theta = t * Math.PI;
        const lat = Math.sin(theta) * (0.34 - Math.abs(rowNorm - 0.45) * 0.14);
        const x = hemi * (0.04 + lat);
        const z = -0.34 - Math.cos(theta * 0.9) * 0.24 - rowNorm * 0.04;
        const nLen = Math.hypot(x, y, z) || 1;
        pts.push({ x, y, z, nx: x / nLen, ny: y / nLen, nz: z / nLen });
      }
      ribbons.push({
        points: pts,
        color: row % 2 === 0 ? '#FB7185' : '#A855F7',
        kind: 'cerebellum',
        width: 1.15,
        phase: row * 0.5,
      });
      arcs.push(pts.map(({ x, y, z }) => ({ x, y, z })));
    }
  }

  // 4. Sculpted Pons & Brainstem Conduits
  for (let sIdx = 0; sIdx < 6; sIdx++) {
    const angle = (sIdx / 6) * Math.PI * 2;
    const pts: HologramPoint3D[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const ponsBulge = Math.exp(-((t - 0.28) ** 2) * 18) * 0.06;
      const rad = (0.11 - t * 0.045) + ponsBulge;
      const x = Math.cos(angle) * rad * 0.9;
      const y = -0.24 - t * 0.56;
      const z = -0.14 - t * 0.12 + Math.sin(angle) * rad + ponsBulge * 0.8;
      const nLen = Math.hypot(x, -0.3, z) || 1;
      pts.push({ x, y, z, nx: x / nLen, ny: -0.3 / nLen, nz: z / nLen });
    }
    ribbons.push({
      points: pts,
      color: sIdx % 2 === 0 ? '#38BDF8' : '#2DD4BF',
      kind: 'brainstem',
      width: 1.1,
      phase: sIdx * 0.7,
    });
    arcs.push(pts.map(({ x, y, z }) => ({ x, y, z })));
  }

  // 5. Internal Corpus Callosum & Thalamocortical Axon Pathways (multi-color white matter arcs)
  const axonColors = ['#22D3EE', '#A855F7', '#10B981', '#EC4899', '#F59E0B', '#3B82F6'];
  for (let a = 0; a < 14; a++) {
    const seed = 1800 + a;
    const zSpan = -0.45 + (a / 13) * 0.96;
    const pts: HologramPoint3D[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = -0.44 + t * 0.88;
      const arch = Math.sin(t * Math.PI);
      const y = -0.05 + arch * (0.28 + (a % 3) * 0.05);
      const z = zSpan + Math.cos(t * Math.PI) * 0.06;
      pts.push({ x, y, z, nx: 0, ny: 1, nz: 0 });
    }
    ribbons.push({
      points: pts,
      color: axonColors[a % axonColors.length],
      kind: 'axon',
      width: 0.85,
      phase: seededFloat(seed, 4) * Math.PI * 2,
    });
  }

  // Inner limbic core glowing sparks
  for (let i = 0; i < 32; i++) {
    const t = i / 31;
    particles.push({
      x: (seededFloat(i + 500, 3) - 0.5) * 0.24,
      y: 0.02 + Math.sin(t * Math.PI) * 0.18,
      z: -0.42 + t * 0.84,
      color: axonColors[i % axonColors.length],
      hemisphere: 'core',
      phase: seededFloat(i + 500, 5) * Math.PI * 2,
    });
  }

  return { arcs, ribbons, lobeGlows, particles };
}

export interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
  visible: boolean;
}

export function projectPoint3D(params: {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  zoom: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
}): ProjectedPoint {
  const { x, y, z, yaw, pitch, zoom, panX, panY, width, height } = params;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  const cameraDist = 3.2;
  const denom = cameraDist - z2;
  if (denom <= 0.35) {
    return { sx: width / 2, sy: height / 2, depth: z2, scale: 0, visible: false };
  }

  const baseSize = Math.min(width, height) * 0.37;
  const perspective = (cameraDist / denom) * zoom;
  const sx = width / 2 + panX + x1 * baseSize * perspective;
  const sy = height / 2 + panY - y2 * baseSize * perspective;

  return {
    sx,
    sy,
    depth: z2,
    scale: perspective,
    visible: true,
  };
}

export function computeFocusCameraForNode(
  node: NeuralMemoryNode,
  viewportWidth: number
): {
  yaw: number;
  pitch: number;
  zoom: number;
  panX: number;
  panY: number;
} {
  const yaw = -Math.atan2(node.x, node.z || 0.001);
  const horiz = Math.sqrt(node.x * node.x + node.z * node.z);
  const pitch = Math.max(-0.68, Math.min(0.68, Math.atan2(node.y, horiz || 0.001) * 0.55));
  const zoom = viewportWidth < 640 ? 1.52 : 1.72;
  const panX = viewportWidth >= 900 ? -Math.min(140, viewportWidth * 0.14) : 0;
  const panY = viewportWidth < 900 ? -42 : 0;
  return { yaw, pitch, zoom, panX, panY };
}

export interface CorticalVertexSample {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  sulcus: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const LOBE_COLOR_ANCHORS: ReadonlyArray<{
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
}> = [
  { x: -0.36, y: 0.22, z: 0.62, r: 0.13, g: 0.83, b: 0.93 }, // L Frontal: Vivid Cyan #22D3EE
  { x: 0.36, y: 0.22, z: 0.62, r: 0.23, g: 0.51, b: 0.96 }, // R Frontal: Electric Blue #3B82F6
  { x: -0.36, y: 0.50, z: -0.14, r: 0.06, g: 0.78, b: 0.54 }, // L Parietal: Neon Emerald #10B981
  { x: 0.36, y: 0.50, z: -0.14, r: 0.96, g: 0.64, b: 0.09 }, // R Parietal: Luminous Amber #F59E0B
  { x: -0.58, y: -0.06, z: 0.14, r: 0.66, g: 0.33, b: 0.97 }, // L Temporal: Vivid Violet #A855F7
  { x: 0.58, y: -0.06, z: 0.14, r: 0.93, g: 0.28, b: 0.60 }, // R Temporal: Hot Magenta #EC4899
  { x: -0.24, y: 0.14, z: -0.72, r: 0.98, g: 0.44, b: 0.52 }, // L Occipital: Coral Rose #FB7185
  { x: 0.24, y: 0.14, z: -0.72, r: 0.18, g: 0.83, b: 0.75 }, // R Occipital: Aqua Mint #2DD4BF
];

function sampleSpectrumColor(x: number, y: number, z: number): { r: number; g: number; b: number } {
  let wSum = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (let i = 0; i < LOBE_COLOR_ANCHORS.length; i++) {
    const a = LOBE_COLOR_ANCHORS[i];
    const dx = x - a.x;
    const dy = y - a.y;
    const dz = z - a.z;
    const distSq = dx * dx + dy * dy + dz * dz + 0.08;
    const w = 1 / (distSq * distSq);
    wSum += w;
    rSum += a.r * w;
    gSum += a.g * w;
    bSum += a.b * w;
  }
  return { r: rSum / wSum, g: gSum / wSum, b: bSum / wSum };
}

/**
 * Sculpts a closed unit sphere vertex (sx, sy, sz) into an anatomically realistic
 * cerebral hemisphere (left: -1, right: +1) with longitudinal fissure wall,
 * frontal pole taper, temporal lobe swell, Sylvian & central fissures,
 * occipital tentorial arch, ridged gyri/sulci relief, and multi-spectrum fMRI coloring.
 */
export function sculptCorticalSurfacePoint(
  hemiSign: -1 | 1,
  sx: number,
  sy: number,
  sz: number
): CorticalVertexSample {
  const lat = sx * hemiSign; // >0 = lateral exterior, <0 = medial wall facing fissure
  const lateralMask = smoothstep(-0.18, 0.26, lat);

  // Frontal taper + occipital rounding
  const frontalTaper = 1 - smoothstep(0.12, 0.96, sz) * 0.26;
  const occipitalTaper = 1 - smoothstep(-0.15, -0.98, sz) * 0.22;
  const widthEnv = frontalTaper * occipitalTaper;

  // Temporal lobe lateral & downward thumb bulge
  const temporalMask =
    Math.exp(-((sz - 0.14) ** 2) * 4.5) *
    Math.exp(-((sy + 0.26) ** 2) * 5.2) *
    smoothstep(0.08, 0.55, lat);

  // Sylvian fissure (lateral sulcus) deep crease right above the temporal lobe
  const sylvianLineY = -0.02 + sz * 0.22;
  const sylvianMask =
    Math.exp(-((sy - sylvianLineY) ** 2) * 48) *
    smoothstep(-0.22, 0.08, sz) *
    (1 - smoothstep(0.42, 0.72, sz)) *
    smoothstep(0.24, 0.65, lat);

  // Central sulcus (Rolandic fissure) across superior-lateral convexity
  const centralMask =
    Math.exp(-((sz - 0.05) ** 2) * 38) *
    smoothstep(0.15, 0.62, sy) *
    smoothstep(0.05, 0.5, lat);

  // Medial fissure gap + flat inner wall + full curved lateral envelope
  const rawLatExtent =
    lat >= 0
      ? 0.032 + (0.64 * Math.pow(lat, 0.86) * widthEnv + temporalMask * 0.16)
      : 0.032 + Math.max(-0.01, lat * 0.04);

  const zScaled = sz * 0.94 + temporalMask * 0.06;

  // Underside anatomical hollows: frontal orbital scoop + posterior tentorial notch for cerebellum
  const orbitalScoop =
    smoothstep(0.22, 0.8, sz) * smoothstep(-0.12, -0.78, sy) * 0.16;
  const tentorialArch =
    smoothstep(-0.16, -0.82, sz) * smoothstep(-0.04, -0.88, sy) * 0.24;

  const yScaled =
    sy * 0.61 * (0.86 + 0.14 * (1 - Math.abs(sz) * 0.35)) +
    0.07 +
    orbitalScoop +
    tentorialArch -
    temporalMask * 0.13;

  const baseX = hemiSign * rawLatExtent;
  const baseY = yScaled;
  const baseZ = zScaled;

  // Domain-warped organic multi-octave cortical gyri & sulci
  const wx = baseX * 6.8 + 0.62 * Math.sin(baseY * 8.2 + baseZ * 5.4);
  const wy = baseY * 7.2 + 0.62 * Math.cos(baseZ * 7.6 - baseX * 6.1);
  const wz = baseZ * 6.1 + 0.62 * Math.sin(baseX * 7.4 - baseY * 6.6);

  const f1 = 1 - Math.abs(Math.sin(wx * 1.15 + wy * 0.82 + Math.cos(wz * 0.95)));
  const f2 = 1 - Math.abs(Math.cos(wz * 1.55 - wx * 0.92 + Math.sin(wy * 1.25)));
  const f3 = 0.5 + 0.5 * Math.sin(wx * 2.4 - wy * 2.1 + wz * 2.3);
  const rawGyrus = clamp01(f1 * 0.54 + f2 * 0.32 + f3 * 0.14);

  // Rounded broad gyri ridges, sharp deep sulci valleys
  const ridge = Math.pow(rawGyrus, 0.72);
  const grooveSuppress = clamp01(sylvianMask * 0.92 + centralMask * 0.55);
  const sulcus = clamp01((1 - ridge) * 0.85 + grooveSuppress * 0.65);

  const reliefAmp = (0.044 * (ridge - 0.45) - grooveSuppress * 0.068) * lateralMask;

  // Displace outward along hemisphere center normal
  const cx = baseX - hemiSign * 0.18;
  const cy = baseY - 0.04;
  const cz = baseZ;
  const cLen = Math.hypot(cx, cy, cz) || 1;

  const finalX =
    hemiSign * Math.max(0.026, Math.abs(baseX + (cx / cLen) * reliefAmp));
  const finalY = baseY + (cy / cLen) * reliefAmp;
  const finalZ = baseZ + (cz / cLen) * reliefAmp;

  const baseColor = sampleSpectrumColor(finalX, finalY, finalZ);
  // Deepen crevices for strong 3D relief while brightening raised gyri crowns
  const shade = 0.42 + ridge * 0.68 - grooveSuppress * 0.28;
  const medialDim = 0.64 + 0.36 * lateralMask;

  return {
    x: finalX,
    y: finalY,
    z: finalZ,
    r: clamp01(baseColor.r * shade * medialDim),
    g: clamp01(baseColor.g * shade * medialDim),
    b: clamp01(baseColor.b * shade * medialDim),
    sulcus,
  };
}

/**
 * Sculpts paired Cerebellum hemispheres tucked underneath the occipital lobe
 * with characteristic fine horizontal folia ridges.
 */
export function sculptCerebellumSample(
  hemiSign: -1 | 1,
  sx: number,
  sy: number,
  sz: number
): CorticalVertexSample {
  const foliaWave = 0.5 + 0.5 * Math.sin(sy * 34.0 + sz * 5.0);
  const ridge = Math.pow(foliaWave, 0.78);
  const disp = (ridge - 0.5) * 0.022;

  const x = hemiSign * (0.21 + sx * (0.20 + disp));
  const y = -0.37 + sy * (0.17 + disp * 0.6);
  const z = -0.45 + sz * (0.24 + disp);

  const shade = 0.55 + ridge * 0.55;
  const isUpper = smoothstep(-0.4, 0.6, sy);
  // Blend Vivid Violet -> Coral Rose across cerebellum folia
  const r = clamp01((0.68 + isUpper * 0.28) * shade);
  const g = clamp01((0.28 + isUpper * 0.16) * shade);
  const b = clamp01((0.82 - isUpper * 0.25) * shade);

  return { x, y, z, r, g, b, sulcus: 1 - ridge };
}

/**
 * Sculpts the Pons bulge and tapered Medulla Oblongata brainstem.
 */
export function sculptBrainstemSample(
  angle: number,
  t: number // 0 = midbrain top -> 1 = lower medulla
): CorticalVertexSample {
  const ponsBulge = Math.exp(-((t - 0.30) ** 2) * 16) * 0.062;
  const radius = 0.125 - t * 0.052 + ponsBulge;
  const striation = 0.5 + 0.5 * Math.sin(angle * 8 + t * 14);
  const x = Math.cos(angle) * radius * 0.92;
  const y = -0.18 - t * 0.62;
  const z = -0.12 - t * 0.14 + Math.sin(angle) * radius + ponsBulge * 0.85;

  const shade = 0.68 + striation * 0.34;
  return {
    x,
    y,
    z,
    r: clamp01(0.22 * shade),
    g: clamp01(0.76 * shade),
    b: clamp01(0.92 * shade),
    sulcus: 1 - striation,
  };
}

