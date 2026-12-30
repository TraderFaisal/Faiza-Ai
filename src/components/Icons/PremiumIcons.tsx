import React from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Briefcase,
  Cake,
  Coffee,
  Compass,
  Crown,
  Flame,
  Flower2,
  Gamepad2,
  Gem,
  Hand,
  Heart,
  HeartHandshake,
  Home,
  Laugh,
  Leaf,
  Lightbulb,
  MessageCircle,
  Moon,
  MoonStar,
  Newspaper,
  Orbit,
  PartyPopper,
  Rocket,
  Scale,
  Scissors,
  Shield,
  ShieldAlert,
  Shirt,
  Smile,
  Sparkles,
  Square,
  Sun,
  Swords,
  Target,
  Trophy,
  Users,
  Wand2,
  Zap,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react';
import type { CaptionCategoryId } from '../../types/captionStudio.ts';

const CAPTION_CATEGORY_ICON_MAP: Record<CaptionCategoryId, LucideIcon> = {
  'romantic-love': Heart,
  'flirty-sensual': Flame,
  'islamic-spiritual': MoonStar,
  'sad-emotional': Moon,
  'attitude-savage': Swords,
  friendship: Users,
  'life-philosophy': Orbit,
  'motivation-success': Rocket,
  'self-love-confidence': Crown,
  'nature-travel': Leaf,
  'birthday-celebration': Cake,
  'family-relationships': Home,
  'social-media-aesthetic': Sparkles,
  'news-current-affairs': Newspaper,
  'funny-witty': Laugh,
};

export interface CaptionCategoryIconProps {
  categoryId: CaptionCategoryId;
  accentHex?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Luxury glowing vector emblem for Caption Writer Studio categories (zero emojis).
 */
export const CaptionCategoryIcon: React.FC<CaptionCategoryIconProps> = ({
  categoryId,
  accentHex = '#F5BE16',
  size = 'md',
  className = '',
}) => {
  const Icon = CAPTION_CATEGORY_ICON_MAP[categoryId] || Sparkles;
  const boxSize =
    size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-11 h-11 rounded-2xl' : 'w-9 h-9 rounded-xl';
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4.5 h-4.5';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center border shrink-0 transition-transform duration-200 ${boxSize} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${accentHex}26 0%, ${accentHex}0D 100%)`,
        borderColor: `${accentHex}55`,
        boxShadow: `0 0 18px ${accentHex}28, inset 0 1px 0 rgba(255,255,255,0.18)`,
      }}
    >
      <Icon
        className={iconSize}
        style={{
          color: accentHex,
          filter: `drop-shadow(0 0 6px ${accentHex}70)`,
        }}
        strokeWidth={1.9}
      />
    </span>
  );
};

/**
 * Custom metallic Motion Studio V2 brand emblem (inline SVG, zero emojis).
 */
export const MotionProEmblemSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="faizaMotionGold" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFF5B8" />
        <stop offset="0.45" stopColor="#FACC15" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <rect x="2.5" y="4.5" width="23" height="19" rx="4.5" stroke="url(#faizaMotionGold)" strokeWidth="1.8" fill="rgba(250,204,21,0.1)" />
    <path d="M11.5 9.8L18.5 14L11.5 18.2V9.8Z" fill="url(#faizaMotionGold)" />
    <path d="M6 4.5V23.5M22 4.5V23.5" stroke="url(#faizaMotionGold)" strokeWidth="1" strokeOpacity="0.45" />
  </svg>
);

/**
 * Maps any legacy emoji key or semantic token used in Chat, Companion, Savage,
 * HUD Mood, or Girlfriend modules to a clean Lucide vector icon.
 */
const EMOJI_TOKEN_TO_ICON: Record<string, { icon: LucideIcon; color: string }> = {
  '🔥': { icon: Flame, color: '#F97316' },
  '😈': { icon: Swords, color: '#C084FC' },
  '🧠': { icon: Lightbulb, color: '#38BDF8' },
  '💀': { icon: ShieldAlert, color: '#94A3B8' },
  '😂': { icon: Laugh, color: '#FACC15' },
  '😄': { icon: Smile, color: '#FACC15' },
  '😊': { icon: Smile, color: '#FDE047' },
  '😏': { icon: Sparkles, color: '#C084FC' },
  '⚔️': { icon: Swords, color: '#F43F5E' },
  '⚔': { icon: Swords, color: '#F43F5E' },
  '🌹': { icon: Flower2, color: '#FB7185' },
  '🌸': { icon: Flower2, color: '#F9A8D4' },
  '💗': { icon: Heart, color: '#F472B6' },
  '💕': { icon: Heart, color: '#F472B6' },
  '❤️': { icon: Heart, color: '#FB7185' },
  '❤': { icon: Heart, color: '#FB7185' },
  '💜': { icon: Gem, color: '#C084FC' },
  '🤍': { icon: Heart, color: '#E2E8F0' },
  '✨': { icon: Sparkles, color: '#FDE047' },
  '🌙': { icon: Moon, color: '#93C5FD' },
  '☕': { icon: Coffee, color: '#F59E0B' },
  '🎯': { icon: Target, color: '#FB7185' },
  '🚀': { icon: Rocket, color: '#38BDF8' },
  '🙏': { icon: HeartHandshake, color: '#34D399' },
  '🌿': { icon: Leaf, color: '#4ADE80' },
  '⚡': { icon: Zap, color: '#FACC15' },
  '🔎': { icon: Compass, color: '#67E8F9' },
  '🛡️': { icon: Shield, color: '#38BDF8' },
  '🛡': { icon: Shield, color: '#38BDF8' },
  '😲': { icon: Sparkles, color: '#67E8F9' },
  '🎉': { icon: PartyPopper, color: '#FACC15' },
  '🎮': { icon: Gamepad2, color: '#A78BFA' },
  '📚': { icon: BookOpen, color: '#38BDF8' },
  '📖': { icon: BookOpen, color: '#60A5FA' },
  '👑': { icon: Crown, color: '#FACC15' },
  '💼': { icon: Briefcase, color: '#60A5FA' },
  '⚖️': { icon: Scale, color: '#94A3B8' },
  '📊': { icon: Activity, color: '#2DD4BF' },
  '🏆': { icon: Trophy, color: '#FACC15' },
  '🏅': { icon: Award, color: '#FACC15' },
  '👗': { icon: Shirt, color: '#F472B6' },
  '🏡': { icon: Home, color: '#F59E0B' },
  '☀️': { icon: Sun, color: '#FACC15' },
  '☀': { icon: Sun, color: '#FACC15' },
  '✨ ': { icon: Sparkles, color: '#FDE047' },
  '✊': { icon: Square, color: '#94A3B8' },
  '✋': { icon: Hand, color: '#38BDF8' },
  '✌️': { icon: Scissors, color: '#FACC15' },
  '✌': { icon: Scissors, color: '#FACC15' },
  '💬': { icon: MessageCircle, color: '#67E8F9' },
  '🪄': { icon: Wand2, color: '#C084FC' },
  '⚠️': { icon: AlertTriangle, color: '#FBBF24' },
  '⚠': { icon: AlertTriangle, color: '#FBBF24' },
};

export const SemanticVectorIcon: React.FC<{
  token?: string | null;
  className?: string;
  color?: string;
  fallback?: LucideIcon;
}> = ({ token, className = 'w-3.5 h-3.5', color, fallback = Sparkles }) => {
  const key = (token || '').trim();
  const match = EMOJI_TOKEN_TO_ICON[key];
  const Icon = match?.icon || fallback;
  const resolvedColor = color || match?.color || 'currentColor';
  return (
    <Icon
      className={`shrink-0 ${className}`}
      style={{ color: resolvedColor }}
      strokeWidth={1.9}
      aria-hidden="true"
    />
  );
};
