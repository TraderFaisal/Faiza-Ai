import type { JarvisState, UiDesignId } from '../../types/faiza.ts';

export function getJarvisStatusText(state: JarvisState): string {
  switch (state) {
    case 'LISTENING':
      return 'LISTENING';
    case 'TRANSCRIBING':
      return 'TRANSCRIBING SPEECH';
    case 'ANALYZING':
      return 'ANALYZING REQUEST';
    case 'THINKING':
      return 'THINKING';
    case 'SEARCHING':
      return 'SEARCHING WEB';
    case 'EXECUTING':
      return 'EXECUTING TOOL';
    case 'SPEAKING':
      return 'SPEAKING';
    case 'WAITING_FOR_USER':
      return 'WAITING FOR USER';
    case 'QUIET_MODE':
      return 'QUIET MODE';
    case 'ERROR':
      return 'ERROR';
    case 'OFFLINE':
      return 'OFFLINE';
    case 'READY':
      return 'SYSTEM READY';
    case 'IDLE':
    default:
      return 'IDLE';
  }
}

export const STARTER_PROMPTS = [
  'Compare the best free AI coding tools today',
  'Ajke Dhaka te weather kemon? Ar amar task gulo dekhao',
  'আজকে আমার কাজের একটা সুন্দর প্ল্যান সাজিয়ে দাও',
  'Summarize my unfinished tasks and remind me what to tackle first',
];

export interface UiDesignMeta {
  id: UiDesignId;
  optionLabel: string;
  name: string;
  tagline: string;
  description: string;
  accentHex: string;
  secondaryHex: string;
  highlights: string[];
}

export const UI_DESIGN_OPTIONS: UiDesignMeta[] = [
  {
    id: 'sentinel',
    optionLabel: 'Option A · Primary OS',
    name: 'FAIZA Command OS',
    tagline: 'Midnight Reticle & Telemetry Deck',
    description:
      'Futuristic 3-zone obsidian AI operating system matching the command-center architecture: fixed 180px navigation rail, real system status, large multi-ring orbital visual supporting all 4 avatar modes, assistant panel, and live weather.',
    accentHex: '#8B5CF6',
    secondaryHex: '#60A5FA',
    highlights: [
      'Large orbital reticle supporting AI Mask, Human & Anime Hologram, and AI Orb',
      'Fixed 180px left AI OS sidebar + real Memory/Disk/Network gauges',
      'Contextual assistant prompt, Today Overview & live Open-Meteo weather',
    ],
  },
  {
    id: 'cinematic',
    optionLabel: 'Option B',
    name: 'Holographic Anime HUD',
    tagline: 'Animated Companion & Voice Stage',
    description:
      'Signature cyberpunk holographic interface featuring FAIZA’s full-body animated anime avatar, speech bubble, live mood meter, Quick Actions, and slide-over conversation drawer.',
    accentHex: '#77DDF7',
    secondaryHex: '#B78CFF',
    highlights: [
      'Full-body layered animated FAIZA anime avatar',
      'Quick Actions, AI Status & Our Conversation cards',
      'Tap-to-Talk & live hands-free Voice Control Dock',
    ],
  },
  {
    id: 'minimal',
    optionLabel: 'Option C',
    name: 'Minimal Futuristic AI',
    tagline: 'Sleek Graphite & Electric Blue',
    description:
      'Ultra-clean monochrome graphite workspace with subtle electric blue accents, crisp typography, streamlined core header, and zero visual clutter.',
    accentHex: '#38BDF8',
    secondaryHex: '#94A3B8',
    highlights: [
      'Distraction-free reading & coding clarity',
      'Compact precision core indicator bar',
      'High-speed mobile & desktop ergonomics',
    ],
  },
  {
    id: 'neural',
    optionLabel: 'Option D',
    name: 'Neural Core / AI Brain',
    tagline: 'Synaptic Memory & Intelligence',
    description:
      'Deep navy and violet neural-mesh backdrop with live synaptic core visualization, surfaced context memories, active routing intelligence, and conversation flow.',
    accentHex: '#B78CFF',
    secondaryHex: '#F0A8D5',
    highlights: [
      'Animated synaptic lattice & neural orb',
      'Live memory & emotional context strip',
      'Balanced core + cognitive stream layout',
    ],
  },
  {
    id: 'command',
    optionLabel: 'Option E',
    name: 'Next-Gen Command Center',
    tagline: 'Full Multi-Module Control Room',
    description:
      'High-density sci-fi command grid displaying AI Core, Tasks & Agenda, Memory Vault, Live Tools, System Diagnostics, and Chat simultaneously.',
    accentHex: '#77DDF7',
    secondaryHex: '#34D399',
    highlights: [
      'Simultaneous Core, Tasks, Memory & Chat',
      'Interactive quick-actions & tool launcher',
      'Precision mission-control telemetry grid',
    ],
  },
];
