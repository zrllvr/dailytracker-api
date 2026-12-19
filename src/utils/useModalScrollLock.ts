import { useEffect } from 'react';
import { isVirtualKeyboardOpen } from './iosViewport';

let lockCount = 0;
let dialogLockCount = 0;
let savedScrollY = 0;
let savedContainerScrollTop = 0;
let touchMoveHandler: ((e: TouchEvent) => void) | null = null;

function isScrollableElement(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  const canScrollY =
    (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
    el.scrollHeight > el.clientHeight + 1;
  const canScrollX =
    (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
    el.scrollWidth > el.clientWidth + 1;
  return canScrollY || canScrollX;
}

function handleLockedTouchMove(e: TouchEvent): void {
  if (e.touches.length > 1) return;

  const target = e.target as HTMLElement | null;
  if (!target) {
    if (e.cancelable) e.preventDefault();
    return;
  }

  if (target instanceof HTMLInputElement && target.type === 'range') {
    return;
  }

  const container = target.closest('[role="dialog"], [data-scroll-lock-allow]');
  if (!container) {
    if (e.cancelable) e.preventDefault();
    return;
  }

  let current: HTMLElement | null = target;
  while (current && current !== container.parentElement) {
    if (isScrollableElement(current)) {
      return;
    }
    current = current.parentElement;
  }

  if (e.cancelable) {
    e.preventDefault();
  }
}

export interface ModalScrollLockOptions {
  isDialog?: boolean;
}

/**
 * Ref-counted iOS-safe background scroll lock for modals, drawers, and bottom sheets.
 * Blocks backdrop and non-scrollable sheet drags from triggering iOS Safari chrome/rubber-banding
 * while allowing touch scrolling inside overflowing modal/sheet containers.
 * Must always be called unconditionally before any early `return null;` in modal components.
 */
export function useModalScrollLock(
  isOpen: boolean,
  options?: ModalScrollLockOptions
): void {
  const isDialog = options?.isDialog ?? true;

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const html = document.documentElement;
    if (isDialog) {
      dialogLockCount += 1;
      html.setAttribute('data-modal-open', 'true');
    }

    if (lockCount === 0) {
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      const body = document.body;
      const scroller = document.getElementById('app-scroll-container');

      if (scroller) {
        savedContainerScrollTop = scroller.scrollTop;
        scroller.style.overflowY = 'hidden';
        scroller.style.touchAction = 'none';
      }

      html.style.overflow = 'hidden';
      html.style.overscrollBehaviorY = 'none';
      body.style.overflow = 'hidden';
      body.style.overscrollBehaviorY = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      if (savedScrollY === 0) {
        body.style.bottom = '0';
      }
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';

      touchMoveHandler = handleLockedTouchMove;
      document.addEventListener('touchmove', touchMoveHandler, { passive: false });
    }

    lockCount += 1;

    return () => {
      if (isDialog) {
        dialogLockCount = Math.max(0, dialogLockCount - 1);
        if (dialogLockCount === 0) {
          html.removeAttribute('data-modal-open');
        }
      }

      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        const body = document.body;
        const scroller = document.getElementById('app-scroll-container');

        if (touchMoveHandler) {
          document.removeEventListener('touchmove', touchMoveHandler);
          touchMoveHandler = null;
        }

        html.style.overflow = '';
        html.style.overscrollBehaviorY = '';
        body.style.overflow = '';
        body.style.overscrollBehaviorY = '';
        body.style.position = '';
        body.style.top = '';
        body.style.bottom = '';
        body.style.left = '';
        body.style.right = '';
        body.style.width = '';
        if (!isVirtualKeyboardOpen()) {
          window.scrollTo(0, savedScrollY);
        }

        if (scroller) {
          scroller.style.overflowY = '';
          scroller.style.touchAction = '';
          scroller.scrollTop = savedContainerScrollTop;
        }
      }
    };
  }, [isOpen, isDialog]);
}
