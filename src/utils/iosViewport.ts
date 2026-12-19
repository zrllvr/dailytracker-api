let initialized = false;
let baselineHeight = 0;
let keyboardOpen = false;
let scrollIntoViewTimerA: number | null = null;
let scrollIntoViewTimerB: number | null = null;

export function isVirtualKeyboardOpen(): boolean {
  return keyboardOpen;
}

export function isTextEntryElement(el: Element | null): el is HTMLElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) {
    return !el.readOnly && !el.disabled;
  }
  if (el instanceof HTMLSelectElement) {
    return !el.disabled;
  }
  if (el instanceof HTMLInputElement) {
    if (el.readOnly || el.disabled) return false;
    switch (el.type) {
      case 'checkbox':
      case 'radio':
      case 'file':
      case 'range':
      case 'button':
      case 'submit':
      case 'reset':
      case 'image':
      case 'hidden':
      case 'color':
      case 'date':
      case 'time':
      case 'datetime-local':
      case 'month':
      case 'week':
        return false;
      default:
        return true;
    }
  }
  return el instanceof HTMLElement && el.isContentEditable;
}

function findScrollableAncestor(el: HTMLElement): HTMLElement | null {
  let cur: HTMLElement | null = el.parentElement;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const style = window.getComputedStyle(cur);
    const canScrollY =
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      cur.scrollHeight > cur.clientHeight + 1;
    if (canScrollY) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

function scrollFocusedElementIntoContainer(el: HTMLElement): void {
  if (!el.isConnected) return;
  const container = findScrollableAncestor(el);
  if (!container) return;

  const containerRect = container.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  if (containerRect.height <= 0) return;

  const topMargin = 16;
  // Reserve room below the active field so nearby action buttons (e.g. Cancel / Save Changes) remain visible
  const bottomReserve = Math.min(84, Math.floor(containerRect.height * 0.28));

  const relativeTop = elRect.top - containerRect.top;
  const relativeBottom = elRect.bottom - containerRect.top;
  const maxVisibleBottom = Math.max(topMargin + elRect.height, containerRect.height - bottomReserve);

  if (relativeTop < topMargin) {
    container.scrollTop += relativeTop - topMargin;
  } else if (relativeBottom > maxVisibleBottom) {
    container.scrollTop += relativeBottom - maxVisibleBottom;
  }
}

function clearPendingScrollTimers(): void {
  if (scrollIntoViewTimerA !== null) {
    window.clearTimeout(scrollIntoViewTimerA);
    scrollIntoViewTimerA = null;
  }
  if (scrollIntoViewTimerB !== null) {
    window.clearTimeout(scrollIntoViewTimerB);
    scrollIntoViewTimerB = null;
  }
}

function scheduleScrollIntoView(el: HTMLElement): void {
  clearPendingScrollTimers();
  window.requestAnimationFrame(() => {
    scrollFocusedElementIntoContainer(el);
  });
  scrollIntoViewTimerA = window.setTimeout(() => {
    scrollFocusedElementIntoContainer(el);
  }, 100);
  scrollIntoViewTimerB = window.setTimeout(() => {
    scrollFocusedElementIntoContainer(el);
  }, 260);
}

function syncVisualViewport(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const html = document.documentElement;
  const vv = window.visualViewport;
  const active = document.activeElement;
  const activeIsText = isTextEntryElement(active);

  if (!vv) {
    if (!activeIsText && keyboardOpen) {
      keyboardOpen = false;
      html.removeAttribute('data-keyboard-open');
    }
    return;
  }

  const layoutHeight = window.innerHeight;
  if (!activeIsText && !keyboardOpen && Math.abs(layoutHeight - vv.height) < 30) {
    baselineHeight = layoutHeight;
  } else if (layoutHeight > baselineHeight) {
    baselineHeight = layoutHeight;
  }

  const referenceHeight = Math.max(layoutHeight, baselineHeight);
  const heightDiff = referenceHeight - vv.height;
  const nextKeyboardOpen = heightDiff > 110;

  if (nextKeyboardOpen) {
    const wasOpen = keyboardOpen;
    keyboardOpen = true;
    html.setAttribute('data-keyboard-open', 'true');
    html.style.setProperty('--vv-top', `${Math.max(0, vv.offsetTop)}px`);
    html.style.setProperty('--vv-left', `${Math.max(0, vv.offsetLeft)}px`);
    html.style.setProperty('--vv-width', `${Math.round(vv.width)}px`);
    html.style.setProperty('--vv-height', `${Math.round(vv.height)}px`);

    if (!wasOpen && activeIsText) {
      scheduleScrollIntoView(active);
    }
  } else {
    const wasOpen = keyboardOpen;
    keyboardOpen = false;
    html.removeAttribute('data-keyboard-open');
    html.style.removeProperty('--vv-top');
    html.style.removeProperty('--vv-left');
    html.style.removeProperty('--vv-width');
    html.style.removeProperty('--vv-height');

    if (wasOpen) {
      window.requestAnimationFrame(() => {
        const curVv = window.visualViewport;
        if (
          window.scrollY !== 0 ||
          window.scrollX !== 0 ||
          (curVv && (curVv.offsetTop > 0.5 || curVv.offsetLeft > 0.5))
        ) {
          window.scrollTo(0, 0);
        }
      });
    }
  }
}

/**
 * Installs a single global iOS/mobile visualViewport + focus controller so that:
 * - Virtual keyboard open/close resizes modal backdrops, sheets, and app shell via CSS vars
 * - Focused fields scroll smoothly inside their own scrollable container (never jumping window)
 * - Viewport scroll reset only runs once the keyboard has genuinely dismissed (not mid-animation on Done)
 */
export function initIOSViewportController(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || initialized) {
    return () => {};
  }

  initialized = true;
  baselineHeight = window.innerHeight;

  const handleViewportChange = () => {
    syncVisualViewport();
    if (keyboardOpen && isTextEntryElement(document.activeElement)) {
      window.requestAnimationFrame(() => {
        if (isTextEntryElement(document.activeElement)) {
          scrollFocusedElementIntoContainer(document.activeElement);
        }
      });
    }
  };

  const handleFocusIn = (e: FocusEvent) => {
    const target = e.target as Element | null;
    if (!isTextEntryElement(target)) return;
    syncVisualViewport();
    scheduleScrollIntoView(target);
  };

  const handleFocusOut = () => {
    clearPendingScrollTimers();
    // Wait a tick for visualViewport to settle (or next focusin when switching inputs);
    // never snap window.scrollTo(0, 0) while the virtual keyboard is still visible.
    window.setTimeout(() => {
      syncVisualViewport();
      if (!keyboardOpen && !isTextEntryElement(document.activeElement)) {
        if (window.scrollY !== 0 || window.scrollX !== 0) {
          window.scrollTo(0, 0);
        }
      }
    }, 120);
  };

  const handleOrientationChange = () => {
    window.setTimeout(() => {
      baselineHeight = window.innerHeight;
      syncVisualViewport();
    }, 250);
  };

  const vv = window.visualViewport;
  vv?.addEventListener('resize', handleViewportChange);
  vv?.addEventListener('scroll', handleViewportChange);
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('orientationchange', handleOrientationChange);
  document.addEventListener('focusin', handleFocusIn);
  document.addEventListener('focusout', handleFocusOut);

  syncVisualViewport();

  return () => {
    initialized = false;
    clearPendingScrollTimers();
    vv?.removeEventListener('resize', handleViewportChange);
    vv?.removeEventListener('scroll', handleViewportChange);
    window.removeEventListener('resize', handleViewportChange);
    window.removeEventListener('orientationchange', handleOrientationChange);
    document.removeEventListener('focusin', handleFocusIn);
    document.removeEventListener('focusout', handleFocusOut);
  };
}
