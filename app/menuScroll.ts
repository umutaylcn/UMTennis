// Mobile browsers hide their scrollbar at rest. Keep a position cue in the
// menu's padding without taking over native scrolling or keyboard navigation.
export function menuScrollRef(menu: HTMLDivElement | null) {
  if (!menu) return;

  const update = () => {
    const height = menu.clientHeight;
    const range = menu.scrollHeight - height;
    if (!height || range <= 0) {
      menu.removeAttribute("data-scrollable");
      return;
    }

    const track = height - 20; // 10px clear of the rounded corners at either end
    const thumb = Math.min(track, Math.max(24, track * height / menu.scrollHeight));
    const progress = Math.max(0, Math.min(1, menu.scrollTop / range));
    menu.style.setProperty("--thumb-height", `${thumb}px`);
    menu.style.setProperty("--thumb-top", `${10 + progress * (track - thumb)}px`);
    menu.toggleAttribute("data-scrollable", true);
  };

  // Adding the gutter changes the content box. Apply it outside the resize
  // observer's delivery cycle and coalesce changes to the list.
  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  };
  const resize = new ResizeObserver(schedule);
  resize.observe(menu);
  const options = new MutationObserver(schedule);
  options.observe(menu, { childList: true, subtree: true });
  menu.addEventListener("scroll", update, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    options.disconnect();
    menu.removeEventListener("scroll", update);
  };
}
