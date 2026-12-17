import type { NokiaGameId } from '../features/nokiaGames/types.ts';

export type ArcadeSectionTab =
  | 'home'
  | 'companion'
  | 'leaderboard'
  | 'multiplayer'
  | 'achievements'
  | 'daily'
  | 'profile';

export type NokiaRuntimeControlAction = 'pause' | 'resume' | 'restart' | 'exit';

export type NokiaCompanionCommandType =
  | 'tip'
  | 'score_check'
  | 'help_win'
  | 'explain'
  | 'stop_commentary'
  | 'resume_commentary';

export interface NokiaGameVoiceCommand {
  action: 'open_hub' | 'open_section' | 'launch_game' | 'control' | 'companion';
  gameId?: NokiaGameId;
  gameTitle?: string;
  control?: NokiaRuntimeControlAction;
  sectionTab?: ArcadeSectionTab;
  companionCommand?: NokiaCompanionCommandType;
}

export function detectNokiaGameCommand(rawText: string): NokiaGameVoiceCommand | null {
  const text = rawText.trim().toLowerCase();
  if (!text) return null;

  // FAIZA Gaming Companion live voice commands
  if (/\b(?:stop|mute|pause|disable|off)\s+(?:gaming\s+|game\s+)?commentary\b/.test(text)) {
    return { action: 'companion', companionCommand: 'stop_commentary' };
  }
  if (/\b(?:resume|start|enable|unmute|on)\s+(?:gaming\s+|game\s+)?commentary\b/.test(text)) {
    return { action: 'companion', companionCommand: 'resume_commentary' };
  }
  if (/\b(?:give|tell|share)(?:\s+me)?\s+(?:a\s+)?(?:gaming|game)\s+tip\b/.test(text)) {
    return { action: 'companion', companionCommand: 'tip' };
  }
  if (/\b(?:how\s+is|what\s+is|check)\s+my\s+(?:current\s+)?score\b/.test(text)) {
    return { action: 'companion', companionCommand: 'score_check' };
  }
  if (/\bhelp\s+me\s+win\b/.test(text)) {
    return { action: 'companion', companionCommand: 'help_win' };
  }
  if (/\bexplain\s+(?:this|the)\s+game\b/.test(text)) {
    return { action: 'companion', companionCommand: 'explain' };
  }

  // Runtime playback voice commands
  if (/\bpause\s+(?:the\s+)?(?:nokia\s+)?game\b/.test(text)) {
    return { action: 'control', control: 'pause' };
  }
  if (/\bresume\s+(?:the\s+)?(?:nokia\s+)?game\b/.test(text)) {
    return { action: 'control', control: 'resume' };
  }
  if (/\brestart\s+(?:the\s+)?(?:nokia\s+)?game\b/.test(text)) {
    return { action: 'control', control: 'restart' };
  }
  if (/\b(?:exit|quit|close)\s+(?:the\s+)?(?:nokia\s+)?game\b/.test(text)) {
    return { action: 'control', control: 'exit' };
  }

  // Require an explicit launch/play/open/show verb so casual questions don't hijack chat
  const hasLaunchVerb =
    /\b(play|start|open|launch|run|show|view|check|khelo|khelbo|chalu\s*koro|khulo|start\s*koro)\b/.test(
      text
    );
  if (!hasLaunchVerb) return null;

  // Arcade Section Navigation Commands
  if (/\b(?:gaming\s+companion|game\s+companion)\b/.test(text)) {
    return { action: 'open_section', sectionTab: 'companion' };
  }
  if (/\b(?:global\s+|arcade\s+)?leaderboard\b/.test(text)) {
    return { action: 'open_section', sectionTab: 'leaderboard' };
  }
  if (/\bmultiplayer(?:\s+mode|\s+arena|\s+lobby)?\b/.test(text)) {
    return { action: 'open_section', sectionTab: 'multiplayer' };
  }
  if (/\bachievements?\b/.test(text)) {
    return { action: 'open_section', sectionTab: 'achievements' };
  }
  if (/\bdaily\s+challenges?\b/.test(text)) {
    return { action: 'open_section', sectionTab: 'daily' };
  }
  if (/\bgaming\s+profile\b/.test(text)) {
    return { action: 'open_section', sectionTab: 'profile' };
  }

  // Specific 9 Nokia Classics
  if (/\bsnake(?:\s*xenzia)?\b/.test(text)) {
    return { action: 'launch_game', gameId: 'snake', gameTitle: 'Snake Xenzia' };
  }
  if (/\bspace\s*impact\b/.test(text)) {
    return { action: 'launch_game', gameId: 'space-impact', gameTitle: 'Space Impact' };
  }
  if (/\bbounce(?:\s*game)?\b/.test(text)) {
    return { action: 'launch_game', gameId: 'bounce', gameTitle: 'Bounce' };
  }
  if (/\btetris(?:\s*classic)?\b/.test(text)) {
    return { action: 'launch_game', gameId: 'tetris', gameTitle: 'Tetris Classic' };
  }
  if (/\b(?:retro\s*)?(?:car\s*racing|racing\s*game)\b/.test(text)) {
    return { action: 'launch_game', gameId: 'car-racing', gameTitle: 'Retro Car Racing' };
  }
  if (/\b(?:pixel\s*)?(?:soccer|football)\b/.test(text)) {
    return { action: 'launch_game', gameId: 'pixel-soccer', gameTitle: 'Pixel Soccer' };
  }
  if (/\b(?:pocket\s*)?(?:ping\s*pong|table\s*tennis|pong)\b/.test(text)) {
    return { action: 'launch_game', gameId: 'ping-pong', gameTitle: 'Pocket Ping Pong' };
  }
  if (/\bbrick\s*breaker\b/.test(text)) {
    return { action: 'launch_game', gameId: 'brick-breaker', gameTitle: 'Brick Breaker' };
  }
  if (/\bmemory\s*match\b/.test(text)) {
    return { action: 'launch_game', gameId: 'memory-match', gameTitle: 'Memory Match' };
  }
  if (
    /\b(?:retro\s*)?nokia(?:\s*3310)?(?:\s*retro)?(?:\s*(?:games?|arcade|hub))?\b/.test(text) ||
    /\bclassic\s+(?:phone\s+)?games?\b/.test(text) ||
    /\barcade\s+home\b/.test(text)
  ) {
    return { action: 'open_hub' };
  }

  return null;
}
