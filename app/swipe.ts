import { useRef, type TouchEvent } from "react";

// Leave screen edges to browser navigation and horizontal controls to the user.
export function useSwipe(onStep: (step: number) => void) {
  const anchor = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: TouchEvent) {
      const touch = e.touches[0];
      anchor.current = null;
      if (
        e.touches.length !== 1 ||
        touch.clientX < 28 ||
        touch.clientX > window.innerWidth - 28 ||
        (e.target as Element).closest(
          "select,input,svg,.dayrail,.bio-controls,.custom-options,.elo-filter-popover",
        )
      )
        return;
      anchor.current = { x: touch.clientX, y: touch.clientY };
    },
    onTouchEnd(e: TouchEvent) {
      const start = anchor.current;
      anchor.current = null;
      if (!start || e.touches.length || !e.changedTouches.length) return;
      const touch = e.changedTouches[0],
        dx = touch.clientX - start.x;
      if (
        Math.abs(dx) > 64 &&
        Math.abs(dx) > 2 * Math.abs(touch.clientY - start.y)
      )
        onStep(dx < 0 ? 1 : -1);
    },
    onTouchCancel() {
      anchor.current = null;
    },
  };
}
