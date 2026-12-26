// Keeps the writing on the lines. Text that sits directly on the ruled page moves in steps of one
// line (see "On the line" in paper.css). A sheet lying on the page can be any height, so the space
// under it is topped up to the next line; whatever follows starts on a line again.
import { useLayoutEffect } from "react";

/** Height of one ruled line in px. Must match --pp-line-h in paper.css. */
export const RULE = 32;

/** Space to add under something `height` px tall so that it ends on a line. */
export function toNextLine(height: number, rule = RULE): number {
  const over = height % rule;
  return over < 0.5 || rule - over < 0.05 ? 0 : rule - over;
}

export function useRuledPage(page: { readonly current: HTMLElement | null }): void {
  useLayoutEffect(() => {
    const root = page.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const snap = (el: HTMLElement, height: number) => {
      const next = `${toNextLine(height)}px`;
      if (el.style.marginBottom !== next) el.style.marginBottom = next;
    };
    const sizes = new ResizeObserver((entries) => entries.forEach((e) => {
      // The observed size keeps fractions of a pixel (offsetHeight rounds, and the page drifts off its
      // lines sheet by sheet) and, unlike getBoundingClientRect, ignores tilts and the entrance animation.
      const el = e.target as HTMLElement;
      snap(el, e.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight);
    }));
    const seen = new Set<HTMLElement>();
    const find = () => {
      for (const el of seen) if (!root.contains(el)) { sizes.unobserve(el); seen.delete(el); }
      root.querySelectorAll<HTMLElement>(".pp-card, .pp-sheets").forEach((el: HTMLElement) => {
        // The sheet on top of a stack is measured as part of its stack.
        if (seen.has(el) || el.parentElement?.closest(".pp-card, .pp-sheets")) return;
        seen.add(el); snap(el, el.offsetHeight); sizes.observe(el, { box: "border-box" });
      });
    };
    find();
    const added = new MutationObserver(find);
    added.observe(root, { childList: true, subtree: true });
    return () => { added.disconnect(); sizes.disconnect(); };
  }, [page]);
}
