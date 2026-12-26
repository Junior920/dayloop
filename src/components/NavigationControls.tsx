"use client";

import { useRouter } from "next/navigation";
import { useRef, useSyncExternalStore, type PointerEvent, type MouseEvent } from "react";

const eventName = "dayloop:rail";
const key = "dayloop.compact";
let fallback = false;
function subscribe(update: () => void) {
  window.addEventListener(eventName, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(eventName, update);
    window.removeEventListener("storage", update);
  };
}
function snapshot() {
  try { return localStorage.getItem(key) === "1"; }
  catch { return fallback; }
}
function collapse(value: boolean) {
  fallback = value;
  try { localStorage.setItem(key, value ? "1" : "0"); } catch {}
  window.dispatchEvent(new Event(eventName));
}
export function useRail() {
  return [useSyncExternalStore(subscribe, snapshot, () => false), collapse] as const;
}

// Let the browser handle plain taps. Commit a horizontal drag once, on release.
export function useDock(openMore?: () => void) {
  const router = useRouter();
  type Point = { clientX: number; clientY: number };
  const gesture = useRef<{id: string; x: number; y: number; moved: boolean} | null>(null);
  const blockClick = useRef(0);

  function clear(nav: HTMLElement) {
    gesture.current = null;
    delete nav.dataset.drag;
    nav.style.removeProperty("--dock-x");
    nav.querySelectorAll("[data-hover-tab]").forEach(el => el.removeAttribute("data-hover-tab"));
  }
  function begin(nav: HTMLElement, id: string, p: Point) {
    clear(nav);
    blockClick.current = 0;
    gesture.current = {id, x:p.clientX, y:p.clientY, moved:false};
  }
  function preview(nav: HTMLElement, x: number) {
    const tabs = Array.from(nav.querySelectorAll<HTMLElement>(":scope > a, :scope > button"));
    if (!tabs.length) return;
    const first = tabs[0].getBoundingClientRect();
    const last = tabs[tabs.length-1].getBoundingClientRect();
    const step = (last.left - first.left) / (tabs.length-1);
    if (!(step > 0)) return;
    const pos = Math.max(0, Math.min(tabs.length-1, (x-first.left-first.width/2)/step));
    const i = Math.round(pos);
    nav.dataset.drag = "true";
    nav.style.setProperty("--dock-x", (pos * step) + "px");
    tabs.forEach((tab, j) => tab.toggleAttribute("data-hover-tab", j === i));
    return tabs[i];
  }
  function move(nav: HTMLElement, id: string, p: Point) {
    const g = gesture.current;
    if (!g || g.id !== id) return;
    const dx = Math.abs(p.clientX - g.x);
    const dy = Math.abs(p.clientY - g.y);
    if (!g.moved && dy > 9 && dy > dx) {
      blockClick.current = Date.now()+450;
      return clear(nav);
    }
    if (!g.moved && dx < 6) return;
    g.moved = true;
    return preview(nav, p.clientX);
  }
  function finish(nav: HTMLElement, id: string, p: Point) {
    if (gesture.current?.id !== id) return;
    const tab = move(nav, id, p);
    clear(nav);
    if (!tab) return;
    blockClick.current = Date.now()+500;
    const rect = nav.getBoundingClientRect();
    if (p.clientY < rect.top-26 || p.clientY > rect.bottom+26 ||
        p.clientX < rect.left-14 || p.clientX > rect.right+14) return;
    if (tab.tagName === "BUTTON") return openMore?.();
    const href = tab.getAttribute("href");
    if (href && href.startsWith("/") && !href.startsWith("//")) router.push(href);
  }
  return {
    onDragStart: (e: React.DragEvent<HTMLElement>) => e.preventDefault(),
    onTouchStart(e: React.TouchEvent<HTMLElement>) {
      if (e.touches.length !== 1) return clear(e.currentTarget);
      const t = e.touches[0];
      begin(e.currentTarget, "t"+t.identifier, t);
    },
    onTouchMove(e: React.TouchEvent<HTMLElement>) {
      if (e.touches.length !== 1) return clear(e.currentTarget);
      const t = e.touches[0];
      move(e.currentTarget, "t"+t.identifier, t);
    },
    onTouchEnd(e: React.TouchEvent<HTMLElement>) {
      const t = e.changedTouches[0];
      if (t) finish(e.currentTarget, "t"+t.identifier, t);
    },
    onTouchCancel(e: React.TouchEvent<HTMLElement>) { clear(e.currentTarget); },
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      begin(e.currentTarget, "p"+e.pointerId, e);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const nav = e.currentTarget;
      if (move(nav, "p"+e.pointerId, e) && e.buttons && !nav.hasPointerCapture(e.pointerId)) {
        try { nav.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
      }
    },
    onPointerUp(e: PointerEvent<HTMLElement>) { finish(e.currentTarget, "p"+e.pointerId, e); },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      if (gesture.current?.id === "p"+e.pointerId) clear(e.currentTarget);
    },
    onLostPointerCapture(e: PointerEvent<HTMLElement>) {
      if (e.target === e.currentTarget && gesture.current?.id === "p"+e.pointerId) clear(e.currentTarget);
    },
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (e.detail && Date.now() < blockClick.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}
