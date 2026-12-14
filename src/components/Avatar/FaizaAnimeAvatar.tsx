import React, { useEffect, useMemo, useRef } from 'react';
import { normalizeEmotionContext } from '../../services/gemini/emotionAnalyzer.ts';
import type {
  AvatarAnimationState15,
  AvatarGesture,
  EmotionSignal,
  JarvisState,
  ScaleLevel,
} from '../../types/faiza.ts';

export type AvatarMoodMode =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'thinking'
  | 'happy'
  | 'excited'
  | 'curious'
  | 'sad'
  | 'comforting'
  | 'sleeping'
  | 'waking'
  | 'blinking'
  | 'surprised'
  | 'focused'
  | 'professional'
  | 'playful'
  | 'caring'
  | 'firm'
  | 'confused'
  | 'greeting'
  | 'farewell'
  | 'error'
  | 'offline';

interface FaizaAnimeAvatarProps {
  state: JarvisState;
  emotion?: EmotionSignal | null;
  audioLevel?: number;
  gesture?: AvatarGesture;
  animationIntensity?: ScaleLevel;
  overrideAvatarState?: AvatarAnimationState15 | null;
  batterySaver?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  onClick?: () => void;
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<FaizaAnimeAvatarProps['size']>, string> = {
  sm: 'h-48 w-28',
  md: 'h-64 w-36',
  lg: 'h-[340px] w-[190px]',
  xl: 'h-[430px] w-[240px]',
  hero: 'h-[clamp(300px,62vh,590px)] w-auto aspect-[360/660]',
};

function map15ToMoodMode(s: AvatarAnimationState15): AvatarMoodMode {
  switch (s) {
    case 'LISTENING':
      return 'listening';
    case 'THINKING':
      return 'thinking';
    case 'SPEAKING':
      return 'speaking';
    case 'HAPPY':
      return 'happy';
    case 'EXCITED':
      return 'excited';
    case 'CURIOUS':
      return 'curious';
    case 'SAD':
      return 'sad';
    case 'COMFORTING':
      return 'comforting';
    case 'SLEEPING':
      return 'sleeping';
    case 'WAKING':
      return 'waking';
    case 'BLINKING':
      return 'blinking';
    case 'SURPRISED':
      return 'surprised';
    case 'FOCUSED':
      return 'focused';
    case 'PROFESSIONAL':
      return 'professional';
    case 'IDLE':
    default:
      return 'idle';
  }
}

function resolveMoodMode(
  state: JarvisState,
  emotion: EmotionSignal | null | undefined,
  gesture: AvatarGesture,
  overrideAvatarState?: AvatarAnimationState15 | null
): AvatarMoodMode {
  if (overrideAvatarState) return map15ToMoodMode(overrideAvatarState);
  if (state === 'OFFLINE' || state === 'QUIET_MODE') return 'offline';
  if (state === 'ERROR') return 'error';
  if (gesture === 'greeting') return 'greeting';
  if (gesture === 'farewell') return 'farewell';
  if (state === 'SPEAKING') return 'speaking';
  if (
    state === 'LISTENING' ||
    state === 'USER_SPEAKING' ||
    state === 'TRANSCRIBING' ||
    state === 'INTERRUPTED'
  ) {
    return 'listening';
  }
  if (
    state === 'THINKING' ||
    state === 'ANALYZING' ||
    state === 'SEARCHING' ||
    state === 'EXECUTING' ||
    state === 'TOOL_EXECUTING'
  ) {
    return 'thinking';
  }
  if (emotion?.avatarState && emotion.avatarState !== 'IDLE') {
    return map15ToMoodMode(emotion.avatarState);
  }
  const normEmotion = normalizeEmotionContext(emotion?.emotion);
  if (normEmotion === 'CURIOUS') return 'curious';
  if (normEmotion === 'SURPRISED') return 'surprised';
  if (normEmotion === 'SAD') return 'sad';
  if (normEmotion === 'EMPATHETIC' || normEmotion === 'AFFECTIONATE') return 'comforting';
  if (normEmotion === 'ANGRY' || normEmotion === 'FRUSTRATED') return 'focused';
  if (normEmotion === 'PLAYFUL') return 'playful';
  if (normEmotion === 'EXCITED') return 'excited';
  if (normEmotion === 'CONFIDENT') return 'professional';
  if (normEmotion === 'WHISPERING') return 'sleeping';
  if (normEmotion === 'HAPPY') return 'happy';
  return 'idle';
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const FaizaAnimeAvatar: React.FC<FaizaAnimeAvatarProps> = ({
  state,
  emotion,
  audioLevel = 0,
  gesture = null,
  animationIntensity = 'Balanced',
  overrideAvatarState = null,
  batterySaver = false,
  size = 'hero',
  onClick,
  className = '',
  label = 'FAIZA AI Companion Avatar',
}) => {
  const mode = useMemo(
    () => resolveMoodMode(state, emotion, gesture, overrideAvatarState),
    [state, emotion, gesture, overrideAvatarState]
  );

  // Live props read inside RAF without restarting animation loop
  const liveRef = useRef({
    mode,
    audioLevel,
    intensity: animationIntensity,
    batterySaver,
    emotionIntensity: emotion?.intensity ?? 0.5,
  });
  liveRef.current = {
    mode,
    audioLevel,
    intensity: animationIntensity,
    batterySaver,
    emotionIntensity: emotion?.intensity ?? 0.5,
  };

  // Articulated SVG group refs (compositor-friendly transform/opacity updates only)
  const auraGroupRef = useRef<SVGGElement | null>(null);
  const coreOrbitRef = useRef<SVGGElement | null>(null);
  const floorRingRef = useRef<SVGGElement | null>(null);
  const bodyRootRef = useRef<SVGGElement | null>(null);
  const hairBackRef = useRef<SVGGElement | null>(null);
  const hairLeftRef = useRef<SVGGElement | null>(null);
  const hairRightRef = useRef<SVGGElement | null>(null);
  const skirtRef = useRef<SVGGElement | null>(null);
  const torsoRef = useRef<SVGGElement | null>(null);
  const butterflyGlowRef = useRef<SVGGElement | null>(null);

  // Arms & hands
  const rightArmRef = useRef<SVGGElement | null>(null);
  const rightForearmRef = useRef<SVGGElement | null>(null);
  const leftArmRef = useRef<SVGGElement | null>(null);
  const leftForearmRef = useRef<SVGGElement | null>(null);

  // Head & facial rig
  const headRef = useRef<SVGGElement | null>(null);
  const ahogeRef = useRef<SVGPathElement | null>(null);
  const pupilLeftRef = useRef<SVGGElement | null>(null);
  const pupilRightRef = useRef<SVGGElement | null>(null);
  const eyelidsOpenRef = useRef<SVGGElement | null>(null);
  const eyelidsClosedRef = useRef<SVGGElement | null>(null);
  const eyelidsHappyRef = useRef<SVGGElement | null>(null);
  const browLeftRef = useRef<SVGPathElement | null>(null);
  const browRightRef = useRef<SVGPathElement | null>(null);
  const blushRef = useRef<SVGGElement | null>(null);

  // Mouth visemes
  const mouthSmileRef = useRef<SVGPathElement | null>(null);
  const mouthOpenRef = useRef<SVGGElement | null>(null);
  const mouthCuriousRef = useRef<SVGGElement | null>(null);
  const mouthConcernRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let blinkTimer = 2.6;
    let blinkProgress = 0;

    // Smoothed rig variables
    const rig = {
      breathe: 0,
      bodySwayX: 0,
      bodyBobY: 0,
      headTilt: 0,
      headNod: 0,
      eyeX: 0,
      eyeY: 0,
      rShoulder: 10,
      rElbow: -8,
      lShoulder: -8,
      lElbow: 10,
      mouthOpen: 0,
      auraScale: 1,
      coreSpin: 0,
    };

    const applyFrame = (t: number, dt: number) => {
      const {
        mode: curMode,
        audioLevel: lvl,
        intensity,
        batterySaver: isSaver,
        emotionIntensity,
      } = liveRef.current;
      const reduced = prefersReduced || intensity === 'Low' || isSaver;
      const emotionScale = 0.8 + Math.min(1, Math.max(0, emotionIntensity)) * 0.4;
      const amp = (intensity === 'High' ? 1.2 : reduced ? 0.15 : 1.0) * (reduced ? 1 : emotionScale);

      // Blink scheduler
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkProgress += dt * 7.5;
        if (blinkProgress >= 1) {
          blinkProgress = 0;
          blinkTimer = curMode === 'listening' ? 3.8 : 2.3 + Math.random() * 2.5;
        }
      }
      const isBlinking =
        curMode === 'sleeping' ||
        curMode === 'blinking' ||
        (!reduced && blinkTimer <= 0 && Math.sin(blinkProgress * Math.PI) > 0.35);

      // Target pose per FAIZA state
      const breathPhase = Math.sin(t * 1.85);
      const hairWave = Math.sin(t * 1.45 - 0.5);
      const sway = Math.sin(t * 0.9) * 1.6 * amp;

      let targetBobY = breathPhase * 2.2 * amp;
      let targetHeadTilt = Math.sin(t * 0.65) * 1.8 * amp;
      let targetHeadNod = breathPhase * 0.7 * amp;
      let targetEyeX = Math.sin(t * 0.45) * 0.9 * amp;
      let targetEyeY = 0;

      // Natural standing pose matching reference illustration (right hand gently forward/out, left hand near chest/waist)
      let targetRShoulder = 12 + Math.sin(t * 1.2) * 2.2 * amp;
      let targetRElbow = -14 + Math.cos(t * 1.2) * 2.5 * amp;
      let targetLShoulder = -12 + Math.cos(t * 1.1) * 2 * amp;
      let targetLElbow = 32 + Math.sin(t * 1.1) * 2.2 * amp;
      let targetMouthOpen = 0;
      let targetAura = 1 + breathPhase * 0.03;

      if (curMode === 'speaking') {
        const speechBoost = Math.max(0.18, Math.min(1, lvl * 1.35));
        targetMouthOpen = reduced ? 0.35 : speechBoost;
        targetHeadNod = Math.sin(t * 6.2) * (1.8 + speechBoost * 2.2) * amp;
        targetHeadTilt = Math.sin(t * 2.4) * 3.5 * amp;
        // Expressive talking hand gestures
        targetRShoulder = 22 + Math.sin(t * 3.4) * (10 + speechBoost * 10) * amp;
        targetRElbow = -28 + Math.cos(t * 4.1) * 12 * amp;
        targetLShoulder = -16 + Math.sin(t * 2.7 + 1.2) * 8 * amp;
        targetLElbow = 40 + Math.cos(t * 3.1) * 10 * amp;
        targetAura = 1.04 + speechBoost * 0.08;
      } else if (curMode === 'listening') {
        targetHeadTilt = -6.5;
        targetHeadNod = -1.5 + Math.sin(t * 2.1) * 1.1 * amp;
        targetEyeX = -0.6;
        targetEyeY = -0.3;
        targetRShoulder = 8;
        targetRElbow = -12;
        targetLShoulder = -10;
        targetLElbow = 22;
        targetAura = 1.05 + Math.min(0.12, lvl * 0.18);
      } else if (curMode === 'thinking') {
        targetHeadTilt = 6.2 + Math.sin(t * 1.1) * 1.2 * amp;
        targetHeadNod = -2.2;
        targetEyeX = 2.0;
        targetEyeY = -1.8;
        // Thoughtful hand raised gracefully toward collarbone/chin
        targetRShoulder = 10;
        targetRElbow = -10;
        targetLShoulder = -26;
        targetLElbow = 92 + Math.sin(t * 1.8) * 3 * amp;
        targetAura = 1.06 + Math.sin(t * 3) * 0.04;
      } else if (curMode === 'happy' || curMode === 'playful' || curMode === 'excited') {
        const bounce = curMode === 'excited' ? 5.2 : curMode === 'playful' ? 4.0 : 3.4;
        targetBobY = Math.abs(Math.sin(t * bounce)) * (curMode === 'excited' ? -6.0 : -4.2) * amp;
        targetHeadTilt = Math.sin(t * 2.8) * (curMode === 'playful' || curMode === 'excited' ? 6.5 : 4.5) * amp;
        targetRShoulder = curMode === 'excited' ? 38 + Math.sin(t * 4.5) * 10 * amp : 26 + Math.sin(t * 3.4) * 6 * amp;
        targetRElbow = -36;
        targetLShoulder = curMode === 'excited' ? -36 - Math.sin(t * 4.5) * 10 * amp : -24 - Math.sin(t * 3.4) * 6 * amp;
        targetLElbow = 42;
        targetAura = curMode === 'excited' ? 1.12 : 1.08;
      } else if (curMode === 'caring' || curMode === 'comforting' || curMode === 'sad') {
        targetBobY = breathPhase * 1.4 * amp;
        targetHeadTilt = curMode === 'sad' ? -6.5 : -4.5;
        targetHeadNod = curMode === 'sad' ? 4.2 : 2.0;
        targetEyeY = curMode === 'sad' ? 1.3 : 0.6;
        targetRShoulder = 14;
        targetRElbow = -20;
        targetLShoulder = -18;
        targetLElbow = 46;
        targetAura = curMode === 'sad' ? 0.98 : 1.04;
      } else if (curMode === 'firm' || curMode === 'focused' || curMode === 'professional') {
        targetHeadTilt = curMode === 'professional' ? 1.5 : 0;
        targetHeadNod = -1.0;
        targetEyeX = 0;
        targetRShoulder = curMode === 'professional' ? 16 : 9;
        targetRElbow = curMode === 'professional' ? -24 : -18;
        targetLShoulder = -14;
        targetLElbow = 32;
        targetAura = 1.05;
      } else if (curMode === 'confused' || curMode === 'curious' || curMode === 'surprised') {
        targetHeadTilt = curMode === 'surprised' ? -3.0 : 10.5;
        targetHeadNod = curMode === 'surprised' ? -3.5 : 1.5;
        targetBobY = curMode === 'surprised' ? -4.5 * amp : breathPhase * 2 * amp;
        targetEyeX = curMode === 'surprised' ? 0 : -1.6;
        targetEyeY = curMode === 'surprised' ? -1.4 : -0.7;
        targetRShoulder = curMode === 'surprised' ? 32 : 18;
        targetRElbow = -38;
        targetLShoulder = curMode === 'surprised' ? -28 : -8;
        targetLElbow = 20;
        targetAura = 1.08;
      } else if (curMode === 'sleeping') {
        targetBobY = Math.sin(t * 1.1) * 1.6 * amp;
        targetHeadTilt = -5.5;
        targetHeadNod = 6.5;
        targetEyeY = 1.6;
        targetRShoulder = 4;
        targetRElbow = -4;
        targetLShoulder = -4;
        targetLElbow = 10;
        targetAura = 0.9;
      } else if (curMode === 'waking') {
        targetBobY = -5.0 * amp;
        targetHeadTilt = 3.5;
        targetHeadNod = -2.5;
        targetRShoulder = 42;
        targetRElbow = -28;
        targetLShoulder = -40;
        targetLElbow = 28;
        targetAura = 1.08;
      } else if (curMode === 'greeting') {
        // Right arm lifted high in a joyful wave!
        const wave = reduced ? 0 : Math.sin(t * 9.5) * 18;
        targetBobY = Math.sin(t * 3.2) * 2.5 * amp;
        targetHeadTilt = -5.5;
        targetRShoulder = 126;
        targetRElbow = -42 + wave;
        targetLShoulder = -12;
        targetLElbow = 34;
        targetAura = 1.09;
      } else if (curMode === 'farewell') {
        const wave = reduced ? 0 : Math.sin(t * 6.5) * 14;
        targetHeadTilt = 4.0;
        targetHeadNod = 3.5;
        targetRShoulder = 112;
        targetRElbow = -34 + wave;
        targetLShoulder = -10;
        targetLElbow = 28;
      } else if (curMode === 'error') {
        targetHeadTilt = -4;
        targetHeadNod = 3;
        targetEyeY = 1.2;
        targetRShoulder = 5;
        targetRElbow = -6;
        targetLShoulder = -6;
        targetLElbow = 18;
      } else if (curMode === 'offline') {
        targetBobY = breathPhase * 0.9 * amp;
        targetHeadNod = 3.5;
        targetEyeY = 1.5;
        targetRShoulder = 4;
        targetRElbow = -4;
        targetLShoulder = -4;
        targetLElbow = 8;
        targetAura = 0.94;
      }

      const blend = reduced ? 1 : Math.min(1, dt * 8.5);
      rig.bodyBobY = lerp(rig.bodyBobY, targetBobY, blend);
      rig.bodySwayX = lerp(rig.bodySwayX, sway, blend);
      rig.headTilt = lerp(rig.headTilt, targetHeadTilt, blend);
      rig.headNod = lerp(rig.headNod, targetHeadNod, blend);
      rig.eyeX = lerp(rig.eyeX, targetEyeX, blend);
      rig.eyeY = lerp(rig.eyeY, targetEyeY, blend);
      rig.rShoulder = lerp(rig.rShoulder, targetRShoulder, blend);
      rig.rElbow = lerp(rig.rElbow, targetRElbow, blend);
      rig.lShoulder = lerp(rig.lShoulder, targetLShoulder, blend);
      rig.lElbow = lerp(rig.lElbow, targetLElbow, blend);
      rig.mouthOpen = lerp(rig.mouthOpen, targetMouthOpen, Math.min(1, dt * 18));
      rig.auraScale = lerp(rig.auraScale, targetAura, blend);
      rig.coreSpin = (rig.coreSpin + dt * (curMode === 'thinking' ? 52 : 16) * amp) % 360;

      // Apply transforms
      bodyRootRef.current?.setAttribute(
        'transform',
        `translate(${rig.bodySwayX.toFixed(2)}, ${rig.bodyBobY.toFixed(2)})`
      );
      torsoRef.current?.setAttribute(
        'transform',
        `translate(0, ${(breathPhase * -0.9 * amp).toFixed(2)}) scale(1, ${(1 + breathPhase * 0.008 * amp).toFixed(4)})`
      );
      skirtRef.current?.setAttribute(
        'transform',
        `rotate(${(Math.sin(t * 1.3) * 1.4 * amp).toFixed(2)} 180 350)`
      );

      // Layered hair sway
      hairBackRef.current?.setAttribute(
        'transform',
        `rotate(${(hairWave * 1.9 * amp).toFixed(2)} 180 120)`
      );
      hairLeftRef.current?.setAttribute(
        'transform',
        `rotate(${(hairWave * 2.6 * amp + rig.headTilt * 0.35).toFixed(2)} 145 145)`
      );
      hairRightRef.current?.setAttribute(
        'transform',
        `rotate(${(-hairWave * 2.3 * amp + rig.headTilt * 0.35).toFixed(2)} 215 145)`
      );

      // Head + ahoge bounce
      headRef.current?.setAttribute(
        'transform',
        `translate(0, ${(rig.headNod * 0.6).toFixed(2)}) rotate(${rig.headTilt.toFixed(2)} 180 165)`
      );
      ahogeRef.current?.setAttribute(
        'transform',
        `rotate(${(Math.sin(t * 2.6) * 5 * amp).toFixed(2)} 184 52)`
      );

      // Arms (Pivot shoulders at Right(140,224) and Left(220,224); Elbows at Right(124,280) and Left(236,280))
      rightArmRef.current?.setAttribute(
        'transform',
        `rotate(${rig.rShoulder.toFixed(2)} 142 224)`
      );
      rightForearmRef.current?.setAttribute(
        'transform',
        `rotate(${rig.rElbow.toFixed(2)} 124 276)`
      );
      leftArmRef.current?.setAttribute(
        'transform',
        `rotate(${rig.lShoulder.toFixed(2)} 218 224)`
      );
      leftForearmRef.current?.setAttribute(
        'transform',
        `rotate(${rig.lElbow.toFixed(2)} 236 276)`
      );

      // Pupils
      pupilLeftRef.current?.setAttribute(
        'transform',
        `translate(${rig.eyeX.toFixed(2)}, ${rig.eyeY.toFixed(2)})`
      );
      pupilRightRef.current?.setAttribute(
        'transform',
        `translate(${rig.eyeX.toFixed(2)}, ${rig.eyeY.toFixed(2)})`
      );

      // Eyelid visibility (open vs blink vs happy crescent)
      const useHappyEyes =
        !isBlinking &&
        (curMode === 'happy' ||
          curMode === 'excited' ||
          curMode === 'playful' ||
          curMode === 'waking' ||
          (curMode === 'greeting' && Math.sin(t * 1.5) > 0.2));
      if (eyelidsOpenRef.current && eyelidsClosedRef.current && eyelidsHappyRef.current) {
        eyelidsOpenRef.current.style.opacity = isBlinking || useHappyEyes ? '0' : '1';
        eyelidsClosedRef.current.style.opacity = isBlinking ? '1' : '0';
        eyelidsHappyRef.current.style.opacity = useHappyEyes ? '1' : '0';
      }

      // Eyebrows expression
      if (browLeftRef.current && browRightRef.current) {
        if (curMode === 'confused' || curMode === 'curious') {
          browLeftRef.current.setAttribute('transform', 'translate(0, -2.5) rotate(-8 160 116)');
          browRightRef.current.setAttribute('transform', 'translate(0, 1.5) rotate(6 200 116)');
        } else if (curMode === 'surprised') {
          browLeftRef.current.setAttribute('transform', 'translate(0, -4.5)');
          browRightRef.current.setAttribute('transform', 'translate(0, -4.5)');
        } else if (
          curMode === 'error' ||
          curMode === 'caring' ||
          curMode === 'comforting' ||
          curMode === 'sad'
        ) {
          browLeftRef.current.setAttribute('transform', 'translate(0, 1) rotate(-10 160 116)');
          browRightRef.current.setAttribute('transform', 'translate(0, 1) rotate(10 200 116)');
        } else if (curMode === 'firm' || curMode === 'focused' || curMode === 'professional') {
          browLeftRef.current.setAttribute('transform', 'translate(0, 1.5) rotate(7 160 116)');
          browRightRef.current.setAttribute('transform', 'translate(0, 1.5) rotate(-7 200 116)');
        } else if (
          curMode === 'happy' ||
          curMode === 'excited' ||
          curMode === 'playful' ||
          curMode === 'greeting'
        ) {
          browLeftRef.current.setAttribute('transform', 'translate(0, -2)');
          browRightRef.current.setAttribute('transform', 'translate(0, -2)');
        } else if (curMode === 'thinking') {
          browLeftRef.current.setAttribute('transform', 'translate(0, -1) rotate(4 160 116)');
          browRightRef.current.setAttribute('transform', 'translate(0, -2) rotate(-5 200 116)');
        } else {
          browLeftRef.current.setAttribute('transform', 'translate(0, 0)');
          browRightRef.current.setAttribute('transform', 'translate(0, 0)');
        }
      }

      // Blush opacity boost when happy/playful/caring/greeting
      if (blushRef.current) {
        blushRef.current.style.opacity =
          curMode === 'happy' ||
          curMode === 'excited' ||
          curMode === 'playful' ||
          curMode === 'greeting'
            ? '0.94'
            : curMode === 'caring' || curMode === 'comforting'
              ? '0.82'
              : curMode === 'offline' || curMode === 'sleeping'
                ? '0.28'
                : '0.62';
      }

      // Mouth viseme switching
      if (
        mouthSmileRef.current &&
        mouthOpenRef.current &&
        mouthCuriousRef.current &&
        mouthConcernRef.current
      ) {
        const showOpenSpeech = curMode === 'speaking' && rig.mouthOpen > 0.14;
        const showHappyOpen =
          curMode === 'happy' ||
          curMode === 'excited' ||
          curMode === 'playful' ||
          curMode === 'greeting';
        const showCurious =
          curMode === 'confused' ||
          curMode === 'curious' ||
          curMode === 'surprised' ||
          curMode === 'thinking';
        const showConcern =
          curMode === 'error' ||
          curMode === 'caring' ||
          curMode === 'sad' ||
          curMode === 'firm';

        mouthSmileRef.current.style.opacity =
          !showOpenSpeech && !showHappyOpen && !showCurious && !showConcern ? '1' : '0';
        mouthCuriousRef.current.style.opacity = !showOpenSpeech && showCurious ? '1' : '0';
        mouthConcernRef.current.style.opacity = !showOpenSpeech && showConcern ? '1' : '0';

        if (showOpenSpeech || showHappyOpen) {
          mouthOpenRef.current.style.opacity = '1';
          const scaleY = showOpenSpeech
            ? 0.45 + rig.mouthOpen * 0.95
            : curMode === 'excited'
              ? 0.92
              : 0.72;
          const scaleX = showOpenSpeech ? 0.92 + Math.sin(t * 14) * 0.08 : 1.05;
          mouthOpenRef.current.setAttribute(
            'transform',
            `translate(180, 159) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}) translate(-180, -159)`
          );
        } else {
          mouthOpenRef.current.style.opacity = '0';
        }
      }

      // Holographic core / floor aura
      auraGroupRef.current?.setAttribute(
        'transform',
        `translate(180, 310) scale(${rig.auraScale.toFixed(3)}) translate(-180, -310)`
      );
      coreOrbitRef.current?.setAttribute(
        'transform',
        `rotate(${rig.coreSpin.toFixed(2)} 180 230)`
      );
      if (butterflyGlowRef.current) {
        butterflyGlowRef.current.style.opacity =
          curMode === 'offline' ? '0.4' : curMode === 'speaking' || curMode === 'thinking' ? '1' : '0.82';
      }
      if (floorRingRef.current) {
        floorRingRef.current.style.opacity = curMode === 'offline' ? '0.35' : '0.95';
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const elapsedSinceLast = (now - lastTime) / 1000;
      if (liveRef.current.batterySaver && elapsedSinceLast < 0.066) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, elapsedSinceLast);
      lastTime = now;
      elapsed += dt;
      applyFrame(elapsed, dt);
      rafId = requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (!document.hidden) lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    applyFrame(0, 0.016);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const auraPrimary =
    mode === 'listening' || mode === 'caring' || mode === 'comforting' || mode === 'curious'
      ? '#77DDF7'
      : mode === 'thinking' || mode === 'focused'
        ? '#38BDF8'
        : mode === 'happy' || mode === 'excited' || mode === 'playful' || mode === 'greeting' || mode === 'waking'
          ? '#F0A8D5'
          : mode === 'firm' || mode === 'surprised'
            ? '#FBBF24'
            : mode === 'professional'
              ? '#34D399'
              : mode === 'error'
                ? '#FB7185'
                : mode === 'offline' || mode === 'sleeping'
                  ? '#64748B'
                  : '#B78CFF';

  const ContainerTag = onClick ? 'button' : 'div';

  return (
    <ContainerTag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={onClick ? label : undefined}
      className={`relative inline-flex items-center justify-center select-none bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77DDF7] rounded-2xl ${
        onClick ? 'cursor-pointer' : ''
      } ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg
        viewBox="0 0 360 660"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full overflow-visible drop-shadow-[0_14px_34px_rgba(125,95,255,0.22)]"
        role="img"
        aria-label={label}
      >
        <defs>
          {/* Hair Gradients */}
          <linearGradient id="faizaHairBackGrad" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#EDE4FF" />
            <stop offset="38%" stopColor="#C4A8FF" />
            <stop offset="78%" stopColor="#8E67E6" />
            <stop offset="100%" stopColor="#5D3EA8" />
          </linearGradient>

          <linearGradient id="faizaHairFrontGrad" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#F5EFFF" />
            <stop offset="55%" stopColor="#CDB5FF" />
            <stop offset="100%" stopColor="#9471EA" />
          </linearGradient>

          <linearGradient id="faizaSkinGrad" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#FFF7F4" />
            <stop offset="75%" stopColor="#FFE8DF" />
            <stop offset="100%" stopColor="#F7D3C9" />
          </linearGradient>

          <linearGradient id="faizaIrisGrad" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#260C46" />
            <stop offset="48%" stopColor="#6B2AD6" />
            <stop offset="82%" stopColor="#B864FA" />
            <stop offset="100%" stopColor="#F0A8D5" />
          </linearGradient>

          <linearGradient id="faizaDressGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D1935" />
            <stop offset="55%" stopColor="#131026" />
            <stop offset="100%" stopColor="#2A1D4C" />
          </linearGradient>

          <linearGradient id="faizaSleeveGrad" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#E5D9FF" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#B492FF" stopOpacity="0.68" />
          </linearGradient>

          <linearGradient id="faizaButterflyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E4B8FF" />
            <stop offset="50%" stopColor="#A66BFF" />
            <stop offset="100%" stopColor="#77DDF7" />
          </linearGradient>

          <linearGradient id="faizaBootGrad" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#231D40" />
            <stop offset="70%" stopColor="#120F24" />
            <stop offset="100%" stopColor="#0A0817" />
          </linearGradient>

          <radialGradient id="faizaFloorAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={auraPrimary} stopOpacity="0.55" />
            <stop offset="55%" stopColor="#77DDF7" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#070911" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="faizaBackAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={auraPrimary} stopOpacity="0.28" />
            <stop offset="65%" stopColor="#77DDF7" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#070911" stopOpacity="0" />
          </radialGradient>

          <filter id="faizaGlowSoft" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Holographic Floor Platform (Feet stand cleanly here) */}
        <g ref={floorRingRef}>
          <ellipse cx="180" cy="614" rx="146" ry="30" fill="url(#faizaFloorAura)" />
          <ellipse
            cx="180"
            cy="615"
            rx="128"
            ry="23"
            fill="none"
            stroke="#77DDF7"
            strokeOpacity="0.55"
            strokeWidth="1.8"
          />
          <ellipse
            cx="180"
            cy="615"
            rx="94"
            ry="15.5"
            fill="none"
            stroke={auraPrimary}
            strokeOpacity="0.72"
            strokeWidth="2"
            strokeDasharray="16 8"
          />
          <ellipse
            cx="180"
            cy="615"
            rx="56"
            ry="8.5"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        </g>

        {/* Subtle AI Back Halo & Energy Orbit Ring */}
        <g ref={auraGroupRef}>
          <circle cx="180" cy="240" r="145" fill="url(#faizaBackAura)" />
          <g ref={coreOrbitRef}>
            <ellipse
              cx="180"
              cy="286"
              rx="148"
              ry="42"
              transform="rotate(-14 180 286)"
              fill="none"
              stroke={auraPrimary}
              strokeOpacity="0.34"
              strokeWidth="1.6"
              strokeDasharray="90 38 18 28"
            />
            <ellipse
              cx="180"
              cy="286"
              rx="132"
              ry="34"
              transform="rotate(11 180 286)"
              fill="none"
              stroke="#77DDF7"
              strokeOpacity="0.28"
              strokeWidth="1.2"
              strokeDasharray="60 45"
            />
          </g>
        </g>

        {/* FULL BODY CHARACTER RIG */}
        <g ref={bodyRootRef}>
          {/* 1. Back Flowing Lavender Hair Mane */}
          <g ref={hairBackRef}>
            <path
              d="M126 112 C94 150, 74 238, 68 338 C64 398, 78 446, 98 468 C94 422, 102 368, 114 338 C110 388, 114 432, 128 456 C134 405, 144 352, 160 326 L200 326 C216 352, 226 405, 232 456 C246 432, 250 388, 246 338 C258 368, 266 422, 262 468 C282 446, 296 398, 292 338 C286 238, 266 150, 234 112 C216 82, 144 82, 126 112 Z"
              fill="url(#faizaHairBackGrad)"
            />
            {/* Soft Inner Hair Highlights */}
            <path
              d="M104 220 C88 290, 82 365, 86 422 C96 378, 108 310, 122 252 Z"
              fill="#F3EBFF"
              fillOpacity="0.32"
            />
            <path
              d="M256 220 C272 290, 278 365, 274 422 C264 378, 252 310, 238 252 Z"
              fill="#F3EBFF"
              fillOpacity="0.32"
            />
          </g>

          {/* 2. Standing Full Legs & Futuristic Boots/Shoes (100% visible) */}
          <g id="faiza-legs-and-feet">
            {/* Left Thigh & Knee (viewer's left = character right leg) */}
            <path
              d="M150 398 L145 486 C144 494, 152 498, 162 496 L171 486 L176 398 Z"
              fill="url(#faizaSkinGrad)"
            />
            {/* Right Thigh & Knee (viewer's right = character left leg) */}
            <path
              d="M184 398 L189 486 L198 496 C208 498, 216 494, 215 486 L210 398 Z"
              fill="url(#faizaSkinGrad)"
            />
            {/* Subtle knee blush/contour */}
            <ellipse cx="158" cy="482" rx="5" ry="3" fill="#F2BEB3" fillOpacity="0.45" />
            <ellipse cx="202" cy="482" rx="5" ry="3" fill="#F2BEB3" fillOpacity="0.45" />

            {/* Thigh-High Tech Boots (with white cuff trim & cyan sole glow) */}
            {/* Character Right Boot (Viewer Left) */}
            <path
              d="M144 484 L172 484 L167 578 L171 604 C172 612, 164 615, 149 615 C137 615, 134 609, 138 599 L144 576 Z"
              fill="url(#faizaBootGrad)"
            />
            <path
              d="M143 484 Q158 490 173 484 L172 492 Q158 498 144 492 Z"
              fill="#F2ECFF"
            />
            <path
              d="M144 492 Q158 498 172 492"
              fill="none"
              stroke="#B78CFF"
              strokeWidth="1.6"
            />
            {/* Boot Sole & Cyan Glow */}
            <path
              d="M137 611 C146 616, 164 616, 171 612"
              fill="none"
              stroke="#77DDF7"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M150 536 L166 536" stroke="#77DDF7" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />

            {/* Character Left Boot (Viewer Right) */}
            <path
              d="M188 484 L216 484 L216 576 L222 599 C226 609, 223 615, 211 615 C196 615, 188 612, 189 604 L193 578 Z"
              fill="url(#faizaBootGrad)"
            />
            <path
              d="M187 484 Q202 490 217 484 L216 492 Q202 498 188 492 Z"
              fill="#F2ECFF"
            />
            <path
              d="M188 492 Q202 498 216 492"
              fill="none"
              stroke="#B78CFF"
              strokeWidth="1.6"
            />
            <path
              d="M189 612 C196 616, 214 616, 223 611"
              fill="none"
              stroke="#77DDF7"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M194 536 L210 536" stroke="#77DDF7" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
          </g>

          {/* 3. Articulated Character Right Arm (Viewer's Left Arm - Waving / Presenting) */}
          <g ref={rightArmRef}>
            {/* Upper Arm + Puffed Detached Sleeve */}
            <path
              d="M142 222 C131 227, 121 245, 118 268 C117 278, 129 282, 136 274 C140 256, 145 240, 148 228 Z"
              fill="url(#faizaSleeveGrad)"
              stroke="#B78CFF"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            {/* Upper sleeve dark band */}
            <path
              d="M133 226 Q140 232 147 229"
              fill="none"
              stroke="#1D1736"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Forearm & Hand */}
            <g ref={rightForearmRef}>
              {/* Translucent sleeve lower puff */}
              <path
                d="M117 268 C108 286, 108 310, 114 322 C122 326, 134 323, 136 312 C137 294, 135 278, 128 272 Z"
                fill="url(#faizaSleeveGrad)"
              />
              {/* Forearm skin */}
              <path
                d="M118 315 L114 344 L128 345 L131 315 Z"
                fill="url(#faizaSkinGrad)"
              />
              {/* Dark futuristic wrist cuff */}
              <rect x="112" y="330" width="17" height="7" rx="2.5" fill="#17132C" stroke="#77DDF7" strokeOpacity="0.45" strokeWidth="0.8" />
              {/* Delicate Anime Hand */}
              <path
                d="M114 343 C109 351, 108 361, 112 365 C115 367, 118 362, 119 357 C119 363, 122 367, 125 364 C127 360, 127 353, 129 349 C131 353, 134 352, 133 347 C131 343, 127 342, 123 342 Z"
                fill="url(#faizaSkinGrad)"
                stroke="#E5B7AD"
                strokeWidth="0.7"
              />
            </g>
          </g>

          {/* 4. Articulated Character Left Arm (Viewer's Right Arm - Chest / Thoughtful Gesture) */}
          <g ref={leftArmRef}>
            <path
              d="M218 222 C229 227, 239 245, 242 268 C243 278, 231 282, 224 274 C220 256, 215 240, 212 228 Z"
              fill="url(#faizaSleeveGrad)"
              stroke="#B78CFF"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            <path
              d="M227 226 Q220 232 213 229"
              fill="none"
              stroke="#1D1736"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <g ref={leftForearmRef}>
              <path
                d="M243 268 C252 286, 252 310, 246 322 C238 326, 226 323, 224 312 C223 294, 225 278, 232 272 Z"
                fill="url(#faizaSleeveGrad)"
              />
              <path
                d="M242 315 L246 344 L232 345 L229 315 Z"
                fill="url(#faizaSkinGrad)"
              />
              <rect x="231" y="330" width="17" height="7" rx="2.5" fill="#17132C" stroke="#B78CFF" strokeOpacity="0.55" strokeWidth="0.8" />
              <path
                d="M246 343 C251 351, 252 361, 248 365 C245 367, 242 362, 241 357 C241 363, 238 367, 235 364 C233 360, 233 353, 231 349 C229 353, 226 352, 227 347 C229 343, 233 342, 237 342 Z"
                fill="url(#faizaSkinGrad)"
                stroke="#E5B7AD"
                strokeWidth="0.7"
              />
            </g>
          </g>

          {/* 5. Torso, Dress, Butterfly Chest Emblem, Belt & Pleated Skirt */}
          <g ref={torsoRef}>
            {/* Neck & Clavicle */}
            <path d="M170 184 L170 212 L190 212 L190 184 Z" fill="url(#faizaSkinGrad)" />
            <path
              d="M150 214 Q180 232 210 214 L214 232 L146 232 Z"
              fill="url(#faizaSkinGrad)"
            />

            {/* High Collar */}
            <path
              d="M167 195 Q180 202 193 195 L195 212 Q180 218 165 212 Z"
              fill="#17132C"
              stroke="#B78CFF"
              strokeOpacity="0.6"
              strokeWidth="1.1"
            />

            {/* Dress Bodice */}
            <path
              d="M148 214 C143 230, 146 266, 152 308 L208 308 C214 266, 217 230, 212 214 L200 210 C192 222, 168 222, 160 210 Z"
              fill="url(#faizaDressGrad)"
            />
            {/* White & Violet Vertical Accent Piping */}
            <path d="M155 216 L157 308" stroke="#E5D9FF" strokeOpacity="0.55" strokeWidth="1.5" />
            <path d="M205 216 L203 308" stroke="#E5D9FF" strokeOpacity="0.55" strokeWidth="1.5" />

            {/* White Chest Bow Ribbons */}
            <path d="M180 236 L168 274 L178 270 L180 248 L182 270 L192 274 Z" fill="#F7F4FF" />
            <path d="M180 236 L176 268" stroke="#B78CFF" strokeOpacity="0.4" strokeWidth="1" />

            {/* Glowing Purple Butterfly Chest Emblem */}
            <g ref={butterflyGlowRef} filter="url(#faizaGlowSoft)">
              <path
                d="M180 232 C173 222, 162 223, 165 233 C167 239, 175 239, 180 236 C185 239, 193 239, 195 233 C198 223, 187 222, 180 232 Z"
                fill="url(#faizaButterflyGrad)"
              />
              <path
                d="M180 236 C174 239, 169 246, 173 249 C177 251, 180 245, 180 240 C180 245, 183 251, 187 249 C191 246, 186 239, 180 236 Z"
                fill="#C49BFF"
              />
              <circle cx="180" cy="235" r="2.2" fill="#FFFFFF" />
            </g>

            {/* Waist Belt + Silver Buckle + Cyan Hip Gem */}
            <rect x="150" y="305" width="60" height="9" rx="3" fill="#18132B" stroke="#8E67E6" strokeWidth="1" />
            <rect x="172" y="304" width="16" height="11" rx="2.5" fill="#E8EEFA" stroke="#7A86A3" strokeWidth="1" />
            <circle cx="204" cy="316" r="4.5" fill="#77DDF7" filter="url(#faizaGlowSoft)" />

            {/* Pleated Skirt */}
            <g ref={skirtRef}>
              <path
                d="M150 314 L120 402 Q150 416 180 410 Q210 416 240 402 L210 314 Z"
                fill="url(#faizaDressGrad)"
              />
              {/* White Side Pleat Panel */}
              <path
                d="M184 316 L194 409 L210 406 L195 316 Z"
                fill="#EFEAFF"
                fillOpacity="0.92"
              />
              {/* Pleat Lines */}
              <path
                d="M160 315 L140 406 M172 315 L164 409 M182 315 L182 410 M200 315 L222 404"
                stroke="#A882FF"
                strokeOpacity="0.48"
                strokeWidth="1.5"
              />
              {/* Hem Violet & Cyan Trim */}
              <path
                d="M122 398 Q150 412 180 406 Q210 412 238 398"
                fill="none"
                stroke="#C9B0FF"
                strokeWidth="2.2"
              />
              {/* Small Cyber Pocket Badge */}
              <rect
                x="136"
                y="346"
                width="18"
                height="15"
                rx="3"
                transform="rotate(14 145 353)"
                fill="#29214D"
                stroke="#77DDF7"
                strokeOpacity="0.7"
                strokeWidth="1"
              />
            </g>
          </g>

          {/* 6. Articulated Head, Facial Rig, Front Hair & Butterfly Hairclip */}
          <g ref={headRef}>
            {/* Left & Right Framing Sidelocks */}
            <g ref={hairLeftRef}>
              <path
                d="M138 110 C123 138, 120 198, 126 254 C132 232, 138 188, 142 146 Z"
                fill="url(#faizaHairFrontGrad)"
              />
            </g>
            <g ref={hairRightRef}>
              <path
                d="M222 110 C237 138, 240 198, 234 254 C228 232, 222 188, 218 146 Z"
                fill="url(#faizaHairFrontGrad)"
              />
            </g>

            {/* Ears */}
            <ellipse cx="141" cy="144" rx="4.5" ry="7.5" fill="url(#faizaSkinGrad)" />
            <ellipse cx="219" cy="144" rx="4.5" ry="7.5" fill="url(#faizaSkinGrad)" />
            {/* Tiny Cyan Ear Cuff */}
            <circle cx="220" cy="151" r="2" fill="#77DDF7" />

            {/* Anime Face Shape */}
            <path
              d="M142 114 C142 94, 218 94, 218 114 C219 144, 214 166, 198 179 C189 186, 171 186, 162 179 C146 166, 141 144, 142 114 Z"
              fill="url(#faizaSkinGrad)"
            />

            {/* Cheek Blush */}
            <g ref={blushRef}>
              <ellipse cx="155" cy="150" rx="8.5" ry="4" fill="#FF94AF" fillOpacity="0.45" />
              <ellipse cx="205" cy="150" rx="8.5" ry="4" fill="#FF94AF" fillOpacity="0.45" />
            </g>

            {/* Delicate Nose */}
            <path d="M180 144 L179 149" stroke="#E0A59A" strokeWidth="1.3" strokeLinecap="round" />

            {/* Eyebrows */}
            <path
              ref={browLeftRef}
              d="M150 120 Q160 115 170 119"
              fill="none"
              stroke="#6B4AA8"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              ref={browRightRef}
              d="M190 119 Q200 115 210 120"
              fill="none"
              stroke="#6B4AA8"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* EYES — Open / Blinking / Happy */}
            <g ref={eyelidsOpenRef}>
              {/* Left Eye (viewer left) */}
              <ellipse cx="160" cy="136" rx="10.5" ry="11.5" fill="#FFFFFF" />
              <g ref={pupilLeftRef}>
                <ellipse cx="160.5" cy="136.5" rx="7.8" ry="9.5" fill="url(#faizaIrisGrad)" />
                <ellipse cx="160.5" cy="136.5" rx="3.8" ry="4.8" fill="#1D0636" />
                <circle cx="157" cy="132" r="2.6" fill="#FFFFFF" />
                <circle cx="164" cy="141" r="1.4" fill="#FFFFFF" fillOpacity="0.9" />
              </g>
              <path
                d="M148.5 133 C152 123.5, 168 123.5, 171.5 133"
                fill="none"
                stroke="#2D154E"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M153 147 Q160 149 167 147"
                fill="none"
                stroke="#9C7FB8"
                strokeWidth="1"
                strokeLinecap="round"
              />

              {/* Right Eye (viewer right) */}
              <ellipse cx="200" cy="136" rx="10.5" ry="11.5" fill="#FFFFFF" />
              <g ref={pupilRightRef}>
                <ellipse cx="199.5" cy="136.5" rx="7.8" ry="9.5" fill="url(#faizaIrisGrad)" />
                <ellipse cx="199.5" cy="136.5" rx="3.8" ry="4.8" fill="#1D0636" />
                <circle cx="196" cy="132" r="2.6" fill="#FFFFFF" />
                <circle cx="203" cy="141" r="1.4" fill="#FFFFFF" fillOpacity="0.9" />
              </g>
              <path
                d="M188.5 133 C192 123.5, 208 123.5, 211.5 133"
                fill="none"
                stroke="#2D154E"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M193 147 Q200 149 207 147"
                fill="none"
                stroke="#9C7FB8"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>

            {/* Closed Blink Eyelids */}
            <g ref={eyelidsClosedRef} style={{ opacity: 0 }}>
              <path
                d="M149 138 Q160 143 171 138"
                fill="none"
                stroke="#2D154E"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M189 138 Q200 143 211 138"
                fill="none"
                stroke="#2D154E"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>

            {/* Happy Crescent Eyes */}
            <g ref={eyelidsHappyRef} style={{ opacity: 0 }}>
              <path
                d="M149 139 Q160 127 171 139"
                fill="none"
                stroke="#2D154E"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
              <path
                d="M189 139 Q200 127 211 139"
                fill="none"
                stroke="#2D154E"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
            </g>

            {/* MOUTH VISEMES */}
            {/* Gentle Default Smile */}
            <path
              ref={mouthSmileRef}
              d="M174 160 Q180 165 186 160"
              fill="none"
              stroke="#C9647A"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Animated Speaking / Happy Open Mouth */}
            <g ref={mouthOpenRef} style={{ opacity: 0 }}>
              <path
                d="M172 157 Q180 156 188 157 C189 167, 184 171, 180 171 C176 171, 171 167, 172 157 Z"
                fill="#A63858"
                stroke="#852642"
                strokeWidth="1"
              />
              <path d="M174 165 Q180 162 186 165 Q180 171 174 165 Z" fill="#F2859C" />
              <path d="M174 157 Q180 159 186 157" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            </g>

            {/* Curious / Thinking 'o' Mouth */}
            <g ref={mouthCuriousRef} style={{ opacity: 0 }}>
              <ellipse cx="180" cy="162" rx="3.4" ry="4" fill="#B54967" />
            </g>

            {/* Concerned / Error Mouth */}
            <path
              ref={mouthConcernRef}
              d="M174 164 Q180 159 186 164"
              fill="none"
              stroke="#B54967"
              strokeWidth="1.9"
              strokeLinecap="round"
              style={{ opacity: 0 }}
            />

            {/* Crown & Bangs */}
            <path
              d="M135 126 C135 80, 225 80, 225 126 C217 106, 206 104, 198 124 C194 108, 186 110, 180 128 C174 110, 166 108, 162 124 C154 104, 143 106, 135 126 Z"
              fill="url(#faizaHairFrontGrad)"
            />
            {/* Hair Gloss Crown Halo */}
            <path
              d="M150 99 Q180 90 210 99"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            {/* Playful Top Ahoge Strand */}
            <path
              ref={ahogeRef}
              d="M180 86 C176 62, 198 48, 206 60 C196 58, 188 68, 185 86 Z"
              fill="url(#faizaHairFrontGrad)"
            />

            {/* Iconic Glowing Butterfly Hairclip (upper-right temple) */}
            <g transform="translate(208, 92) rotate(16)" filter="url(#faizaGlowSoft)">
              <path
                d="M0 0 C-10 -11, -18 -2, -10 5 C-6 9, -2 6, 0 2 C2 6, 6 9, 10 5 C18 -2, 10 -11, 0 0 Z"
                fill="url(#faizaButterflyGrad)"
                stroke="#FFFFFF"
                strokeOpacity="0.7"
                strokeWidth="0.8"
              />
              <path
                d="M0 2 C-6 4, -10 12, -4 14 C-1 15, 0 9, 0 4 C0 9, 1 15, 4 14 C10 12, 6 4, 0 2 Z"
                fill="#A66BFF"
              />
              <circle cx="0" cy="2" r="2" fill="#FFFFFF" />
            </g>
          </g>
        </g>
      </svg>
    </ContainerTag>
  );
};
