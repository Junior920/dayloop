"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import "./admin-menu.css";

export default function AdminMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");

    const close = () => {
      if (wide.matches) ref.current?.close();
    };

    wide.addEventListener("change", close);

    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <>
      <div className="dlDesktop">{children}</div>

      <div className="dlBar">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => ref.current?.showModal()}
        >
          <Menu size={20} aria-hidden />
          Menu
        </button>

        <strong>Dayloop Admin</strong>
      </div>

      <dialog
        ref={ref}
        className="dlDrawer"
        aria-label="Administration menu"
        onClick={(e) => {
          if (
            e.target === e.currentTarget ||
            (e.target instanceof Element && e.target.closest("a"))
          ) {
            ref.current?.close();
          }
        }}
      >
        <div style={{ minHeight: "100%" }}>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => ref.current?.close()}
          >
            <X size={21} />
          </button>

          {children}
        </div>
      </dialog>
    </>
  );
}
