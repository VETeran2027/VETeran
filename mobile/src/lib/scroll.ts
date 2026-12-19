/**
 * Scroll helpers for moving the reader to something that just appeared (a
 * result, an error, the next step).
 *
 * On the web these measured the page against a sticky header and called
 * window.scrollTo. On a phone each screen scrolls inside a ScrollView and the
 * header sits outside it, so the element handle from `@/dom/dom` does the
 * measuring; these keep the web code's call sites unchanged.
 */
import type { ElementHandle } from "@/dom/dom";

type Block = "start" | "center" | "nearest";

/** Kept for call sites that ask; a phone's own setting is honoured by the OS. */
export function prefersReducedMotion(): boolean {
  return false;
}

/** Bring `element` into view inside its scroll container. */
export function scrollIntoViewSafely(element: ElementHandle | null | undefined, block: Block = "start"): void {
  element?.scrollIntoView?.({ block });
}
