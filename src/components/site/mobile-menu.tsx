"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/**
 * A <details> menu that closes itself: after a link or button inside it is tapped, on a tap outside,
 * and on Escape. Without this the menu stays open over the next page.
 */
export function MobileMenu({ children, ...props }: ComponentProps<"details">) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const close = () => el.removeAttribute("open");
    const onDown = (e: PointerEvent) => el.open && !el.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onClick = (e: MouseEvent) => {
      const hit = (e.target as Element).closest("a, button");
      // Submit buttons (sign out) are left alone so the form still sends; the redirect replaces the page.
      if (hit && !hit.closest("summary") && !(hit instanceof HTMLButtonElement && hit.type === "submit")) close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    el.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      el.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <details ref={ref} {...props}>
      {children}
    </details>
  );
}
