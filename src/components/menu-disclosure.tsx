"use client";
import { useEffect, useRef } from "react";

export function MenuDisclosure({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  return (
    <details ref={menu} className={className}>
      {children}
    </details>
  );
}
