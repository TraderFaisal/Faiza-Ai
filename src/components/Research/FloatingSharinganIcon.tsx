import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import {
  getResearchThemePalette,
  type ItachiResearchSettings,
} from '../../types/research.ts';
import { loadLocalItachiSettings } from '../../services/research/characterStorage.ts';

const FLOAT_POS_KEY = 'faiza_sharingan_float_pos_v1';
const FLOAT_HIDDEN_KEY = 'faiza_sharingan_float_hidden_v1';

interface FloatPos {
  x: number;
  y: number;
}

function clampPosition(pos: FloatPos, size = 56): FloatPos {
  if (typeof window === 'undefined') return pos;
  const vw = window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const isMobile = vw < 768;
  const minX = 12;
  const maxX = Math.max(minX, vw - size - 12);
  const minY = isMobile ? 64 : 72;
  // Respect bottom mobile navigation bar & safe area insets
  const bottomClearance = isMobile ? 96 : 24;
  const maxY = Math.max(minY, vh - size - bottomClearance);
  return {
    x: Math.min(maxX, Math.max(minX, Math.round(pos.x))),
    y: Math.min(maxY, Math.max(minY, Math.round(pos.y))),
  };
}

function loadInitialPosition(): FloatPos {
  if (typeof window === 'undefined') return { x: 24, y: 200 };
  const size = 54;
  try {
    const raw = window.localStorage.getItem(FLOAT_POS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FloatPos>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPosition({ x: parsed.x, y: parsed.y }, size);
      }
    }
  } catch {
    // ignore storage errors
  }
  const vh = window.visualViewport?.height ?? window.innerHeight;
  return clampPosition(
    {
      x: 16,
      y: Math.max(96, vh - (window.innerWidth < 768 ? 176 : 112)),
    },
    size
  );
}

export const FloatingSharinganIcon: React.FC = () => {
  const { activePage, setActivePage, firebaseUser, callModeOpen } = useFaiza();
  const userKey = firebaseUser?.uid || null;

  const [settings, setSettings] = useState<ItachiResearchSettings>(() =>
    loadLocalItachiSettings(userKey)
  );
  const [hidden, setHidden] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(FLOAT_HIDDEN_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pos, setPos] = useState<FloatPos>(() => loadInitialPosition());
  const [dragging, setDragging] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const previousPageRef = useRef<typeof activePage>('hud');
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (activePage !== 'research') {
      previousPageRef.current = activePage;
    }
  }, [activePage]);

  useEffect(() => {
    setSettings(loadLocalItachiSettings(userKey));
  }, [userKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onMq);

    const onSettingsUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<ItachiResearchSettings>).detail;
      if (detail) {
        setSettings(detail);
        if (detail.researchModeEnabled && detail.floatingIconEnabled) {
          setHidden(false);
          try {
            window.sessionStorage.removeItem(FLOAT_HIDDEN_KEY);
          } catch {
            // ignore
          }
        }
      }
    };

    const onResize = () => {
      setPos((prev) => clampPosition(prev, 54));
    };

    window.addEventListener('faiza:itachi-settings-updated', onSettingsUpdated);
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      mq.removeEventListener?.('change', onMq);
      window.removeEventListener('faiza:itachi-settings-updated', onSettingsUpdated);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  const handleToggleHud = useCallback(() => {
    if (activePage === 'research') {
      const restore = previousPageRef.current === 'research' ? 'hud' : previousPageRef.current;
      setActivePage(restore);
    } else {
      setActivePage('research');
    }
  }, [activePage, setActivePage]);

  const handleDismiss = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setHidden(true);
    try {
      window.sessionStorage.setItem(FLOAT_HIDDEN_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      setPos(clampPosition({ x: state.originX + dx, y: state.originY + dy }, 54));
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (state.moved) {
      setPos((latest) => {
        const clamped = clampPosition(latest, 54);
        try {
          window.localStorage.setItem(FLOAT_POS_KEY, JSON.stringify(clamped));
        } catch {
          // ignore
        }
        return clamped;
      });
    } else {
      handleToggleHud();
    }
  };

  // Hide completely when mode disabled, floating icon disabled, hidden for session, on research HUD itself, or inside fullscreen call mode
  if (
    !settings.researchModeEnabled ||
    !settings.floatingIconEnabled ||
    hidden ||
    callModeOpen ||
    activePage === 'research'
  ) {
    return null;
  }

  const palette = getResearchThemePalette(settings.uiTheme);
  const noAnim = settings.reducedMotion || prefersReducedMotion;

  return (
    <div
      className="fixed z-30 select-none group"
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        touchAction: 'none',
      }}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggleHud();
          }
        }}
        title="Itachi Uchiha Sharingan"
        aria-label="Open Itachi Uchiha Sharingan Research HUD"
        className={`relative w-[52px] h-[52px] sm:w-[54px] sm:h-[54px] rounded-full flex items-center justify-center border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black transition-transform ${
          dragging ? 'scale-105 cursor-grabbing' : 'hover:scale-105 cursor-grab'
        }`}
        style={{
          borderColor: palette.accent,
          backgroundColor: '#080102',
          boxShadow: `0 8px 24px rgba(0,0,0,0.68), 0 0 18px ${palette.accentGlow}`,
        }}
      >
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className={`w-[82%] h-[82%] ${!noAnim ? 'animate-sharingan-spin' : ''}`}
          style={{ '--sharingan-speed': '20s' } as React.CSSProperties}
        >
          <defs>
            <radialGradient id={`floatSharingan_${settings.uiTheme}`} cx="46%" cy="42%" r="54%">
              <stop offset="0%" stopColor="#FF7A7A" />
              <stop offset="35%" stopColor={palette.accent} />
              <stop offset="78%" stopColor={palette.coreIris} />
              <stop offset="100%" stopColor="#140204" />
            </radialGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="44"
            fill={`url(#floatSharingan_${settings.uiTheme})`}
            stroke="#060102"
            strokeWidth="3"
          />
          {[0, 120, 240].map((deg) => (
            <path
              key={deg}
              d="M50,50 C46,32 57,17 74,13 C63,25 60,37 59,50 Z"
              fill="#060102"
              transform={`rotate(${deg} 50 50)`}
            />
          ))}
          <circle cx="50" cy="50" r="9" fill={palette.accent} stroke="#060102" strokeWidth="2.5" />
          <circle cx="50" cy="50" r="4" fill="#060102" />
        </svg>
      </button>

      {/* Small minimize/dismiss button (always accessible on focus/hover or touch) */}
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Hide floating Sharingan icon"
        title="Hide floating icon"
        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/90 border text-white/80 hover:text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
        style={{ borderColor: palette.border }}
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
};
