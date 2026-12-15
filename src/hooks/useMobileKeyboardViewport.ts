import { useEffect, useSyncExternalStore } from 'react';

export interface MobileKeyboardViewportState {
  keyboardOpen: boolean;
  viewportHeight: number | null;
  viewportOffsetTop: number;
}

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName === 'INPUT') {
    const input = el as HTMLInputElement;
    const nonTextTypes = new Set([
      'button',
      'checkbox',
      'color',
      'file',
      'hidden',
      'image',
      'radio',
      'range',
      'reset',
      'submit',
    ]);
    return !nonTextTypes.has((input.type || 'text').toLowerCase());
  }
  return false;
}

function isMobileOrTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 1024) return true;
  return Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
}

function lockDocumentScroll(): void {
  if (typeof window === 'undefined') return;
  if (window.scrollX !== 0 || window.scrollY !== 0) {
    window.scrollTo(0, 0);
  }
  if (document.documentElement.scrollTop !== 0) {
    document.documentElement.scrollTop = 0;
  }
  if (document.body && document.body.scrollTop !== 0) {
    document.body.scrollTop = 0;
  }
}

// Singleton coordinator state so multiple consumers (e.g. App + SavagePage)
// never install duplicate listeners or tear down global CSS vars on unmount.
let currentState: MobileKeyboardViewportState = {
  keyboardOpen: false,
  viewportHeight:
    typeof window !== 'undefined'
      ? Math.round(window.visualViewport?.height ?? window.innerHeight)
      : null,
  viewportOffsetTop: 0,
};

const listeners = new Set<() => void>();
let consumerCount = 0;
let teardownCoordinator: (() => void) | null = null;

function notifySubscribers() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): MobileKeyboardViewportState {
  return currentState;
}

function ensureCoordinatorMounted(): () => void {
  consumerCount += 1;

  if (typeof window !== 'undefined' && !teardownCoordinator) {
    const rootStyle = document.documentElement.style;
    const vv = window.visualViewport;

    let restingHeight = Math.max(window.innerHeight, vv?.height ?? window.innerHeight);
    let lastWidth = vv?.width ?? window.innerWidth;
    let rafId: number | null = null;
    let settleTimers: number[] = [];
    let prevKeyboardOpen = currentState.keyboardOpen;

    const clearSettleTimers = () => {
      for (const id of settleTimers) {
        window.clearTimeout(id);
      }
      settleTimers = [];
    };

    const syncViewport = () => {
      const layoutHeight = window.innerHeight;
      const vvWidth = vv?.width ?? window.innerWidth;
      const vvHeight = vv?.height ?? layoutHeight;
      const vvOffsetTop = vv ? Math.max(0, vv.offsetTop) : 0;

      const mobile = isMobileOrTouchViewport();
      const editableFocused = isEditableElement(document.activeElement);
      const currentVisibleHeight = Math.min(layoutHeight, vvHeight);

      if (!mobile) {
        restingHeight = Math.max(layoutHeight, vvHeight);
      } else if (Math.abs(vvWidth - lastWidth) > 40) {
        lastWidth = vvWidth;
        restingHeight = Math.max(layoutHeight, vvHeight);
      } else if (!editableFocused && Math.max(layoutHeight, vvHeight) > restingHeight) {
        restingHeight = Math.max(layoutHeight, vvHeight);
      }

      const referenceHeight = Math.max(restingHeight, layoutHeight);
      const heightDrop = referenceHeight - currentVisibleHeight;

      const keyboardOpen =
        mobile &&
        (heightDrop >= 120 ||
          (editableFocused && heightDrop >= 75) ||
          (prevKeyboardOpen && editableFocused && heightDrop >= 55));

      const roundedHeight = Math.max(240, Math.round(currentVisibleHeight));
      const roundedOffsetTop = Math.round(vvOffsetTop);

      // Only override --app-height with pixel height when visualViewport diverges from layoutHeight
      // (e.g. iOS Safari or overlay IME where window.innerHeight does not shrink).
      // When Android adjustResize / interactive-widget=resizes-content resizes layoutHeight natively,
      // keep --app-height: 100% so CSS stays locked to the exact frame without lag or double-counting.
      const layoutResizedToVisual =
        Math.abs(layoutHeight - vvHeight) <= 4 && vvOffsetTop <= 2;

      if (layoutResizedToVisual) {
        rootStyle.setProperty('--app-height', '100%');
        rootStyle.setProperty('--vv-offset-top', '0px');
      } else {
        rootStyle.setProperty('--app-height', `${roundedHeight}px`);
        rootStyle.setProperty('--vv-offset-top', `${roundedOffsetTop}px`);
      }

      document.documentElement.dataset.keyboardOpen = keyboardOpen ? 'true' : 'false';

      if (mobile) {
        lockDocumentScroll();
      }

      const keyboardChanged = prevKeyboardOpen !== keyboardOpen;
      if (keyboardChanged) {
        prevKeyboardOpen = keyboardOpen;
        window.dispatchEvent(
          new CustomEvent('faiza-viewport-keyboard', {
            detail: { open: keyboardOpen, height: roundedHeight, offsetTop: roundedOffsetTop },
          })
        );
      }

      if (
        currentState.keyboardOpen !== keyboardOpen ||
        currentState.viewportHeight !== roundedHeight ||
        currentState.viewportOffsetTop !== roundedOffsetTop
      ) {
        currentState = {
          keyboardOpen,
          viewportHeight: roundedHeight,
          viewportOffsetTop: roundedOffsetTop,
        };
        notifySubscribers();
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncViewport();
      });
    };

    const scheduleSettledSyncs = (delays: number[]) => {
      clearSettleTimers();
      for (const delay of delays) {
        const id = window.setTimeout(() => {
          if (isMobileOrTouchViewport()) lockDocumentScroll();
          syncViewport();
        }, delay);
        settleTimers.push(id);
      }
    };

    const handleOrientationChange = () => {
      lastWidth = -1;
      scheduleSync();
      scheduleSettledSyncs([120, 300]);
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (!isMobileOrTouchViewport()) return;
      if (!isEditableElement(e.target as Element | null)) return;
      lockDocumentScroll();
      scheduleSync();
      scheduleSettledSyncs([120, 280]);
    };

    const handleFocusOut = (e: FocusEvent) => {
      if (!isMobileOrTouchViewport()) return;
      const nextTarget = e.relatedTarget;
      if (
        nextTarget instanceof Element &&
        nextTarget.closest('.keyboard-safe-composer')
      ) {
        return;
      }
      scheduleSettledSyncs([140, 280]);
    };

    const handleViewportScroll = () => {
      if (isMobileOrTouchViewport()) {
        lockDocumentScroll();
      }
      scheduleSync();
    };

    syncViewport();

    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', handleViewportScroll);
    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('scroll', lockDocumentScroll, { passive: true });
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    teardownCoordinator = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearSettleTimers();
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', handleViewportScroll);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('scroll', lockDocumentScroll);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      rootStyle.removeProperty('--app-height');
      rootStyle.removeProperty('--vv-offset-top');
      delete document.documentElement.dataset.keyboardOpen;
      teardownCoordinator = null;
    };
  }

  return () => {
    consumerCount = Math.max(0, consumerCount - 1);
    if (consumerCount === 0 && teardownCoordinator) {
      teardownCoordinator();
    }
  };
}

export function useMobileKeyboardViewport(): MobileKeyboardViewportState {
  useEffect(() => ensureCoordinatorMounted(), []);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
