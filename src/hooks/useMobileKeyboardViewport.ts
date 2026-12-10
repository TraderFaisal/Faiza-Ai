import { useEffect, useState } from 'react';

export interface MobileKeyboardViewportState {
  keyboardOpen: boolean;
  viewportHeight: number | null;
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

export function useMobileKeyboardViewport(): MobileKeyboardViewportState {
  const [state, setState] = useState<MobileKeyboardViewportState>(() => ({
    keyboardOpen: false,
    viewportHeight:
      typeof window !== 'undefined'
        ? Math.round(window.visualViewport?.height ?? window.innerHeight)
        : null,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const rootStyle = document.documentElement.style;
    const vv = window.visualViewport;

    let baselineHeight = Math.max(window.innerHeight, vv?.height ?? window.innerHeight);
    let lastWidth = vv?.width ?? window.innerWidth;
    let rafId: number | null = null;
    let focusSettleTimer: number | null = null;
    let prevKeyboardOpen = false;

    const syncViewport = () => {
      const currentWidth = vv?.width ?? window.innerWidth;
      const currentHeight = vv?.height ?? window.innerHeight;
      const mobile = isMobileOrTouchViewport();
      const editableFocused = isEditableElement(document.activeElement);

      // Reset baseline height cleanly on orientation changes or desktop resize
      if (Math.abs(currentWidth - lastWidth) > 40) {
        lastWidth = currentWidth;
        baselineHeight = Math.max(window.innerHeight, currentHeight);
      } else if (!editableFocused && currentHeight > baselineHeight) {
        baselineHeight = currentHeight;
      } else if (!mobile) {
        baselineHeight = Math.max(window.innerHeight, currentHeight);
      }

      // Compare against both tracked baseline and innerHeight so browsers that resize
      // innerHeight (interactive-widget=resizes-content) AND browsers that only shrink
      // visualViewport (Samsung Internet / older WebViews) are both detected reliably.
      const trackedMax = Math.max(baselineHeight, window.innerHeight);
      const heightDrop = trackedMax - currentHeight;

      const keyboardOpen =
        mobile &&
        (heightDrop >= 135 ||
          (editableFocused && heightDrop >= 85) ||
          (editableFocused &&
            typeof window.screen?.height === 'number' &&
            window.screen.height > 0 &&
            window.innerHeight - currentHeight === 0 &&
            currentHeight < baselineHeight * 0.78));

      const roundedHeight = Math.max(240, Math.round(currentHeight));

      if (keyboardOpen) {
        rootStyle.setProperty('--app-height', `${roundedHeight}px`);
        document.documentElement.dataset.keyboardOpen = 'true';
        lockDocumentScroll();
      } else {
        rootStyle.setProperty('--app-height', '100dvh');
        document.documentElement.dataset.keyboardOpen = 'false';
        if (mobile) {
          lockDocumentScroll();
        }
      }

      if (prevKeyboardOpen !== keyboardOpen) {
        prevKeyboardOpen = keyboardOpen;
        window.dispatchEvent(
          new CustomEvent('faiza-viewport-keyboard', {
            detail: { open: keyboardOpen, height: roundedHeight },
          })
        );
      }

      setState((prev) =>
        prev.keyboardOpen === keyboardOpen && prev.viewportHeight === roundedHeight
          ? prev
          : { keyboardOpen, viewportHeight: roundedHeight }
      );
    };

    const scheduleSync = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncViewport();
      });
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (!isMobileOrTouchViewport()) return;
      if (!isEditableElement(e.target as Element | null)) return;
      lockDocumentScroll();
      scheduleSync();
      if (focusSettleTimer) window.clearTimeout(focusSettleTimer);
      focusSettleTimer = window.setTimeout(() => {
        lockDocumentScroll();
        syncViewport();
      }, 120);
    };

    const handleFocusOut = () => {
      if (!isMobileOrTouchViewport()) return;
      if (focusSettleTimer) window.clearTimeout(focusSettleTimer);
      focusSettleTimer = window.setTimeout(() => {
        lockDocumentScroll();
        syncViewport();
      }, 140);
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
    window.addEventListener('orientationchange', scheduleSync);
    window.addEventListener('scroll', lockDocumentScroll, { passive: true });
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (focusSettleTimer) window.clearTimeout(focusSettleTimer);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', handleViewportScroll);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      window.removeEventListener('scroll', lockDocumentScroll);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      rootStyle.removeProperty('--app-height');
      delete document.documentElement.dataset.keyboardOpen;
    };
  }, []);

  return state;
}
