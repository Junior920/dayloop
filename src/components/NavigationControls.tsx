"use client";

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

// Capture only after horizontal intent so ordinary taps still reach Next links.
export function useDock() {
  const start = useRef<{ id:number; x:number; y:number; moving:boolean } | null>(null);
  const suppress = useRef(0);
  function reset(nav: HTMLElement) {
    start.current = null;
    nav.removeAttribute("data-drag");
    nav.style.removeProperty("--dock-x");
    nav.querySelectorAll("[data-hover-tab]").forEach(el => el.removeAttribute("data-hover-tab"));
  }
  function target(nav: HTMLElement, x: number) {
    const tabs = nav.querySelectorAll<HTMLElement>(":scope > a, :scope > button");
    const first = tabs[0].getBoundingClientRect();
    const offset = Math.min(tabs.length - 1, Math.max(0, (x - first.left) / first.width - .5));
    return { tabs, offset, index:Math.round(offset) };
  }
  return {
    onDragStart: (event: React.DragEvent<HTMLElement>) => event.preventDefault(),
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      suppress.current = 0;
      start.current = { id:event.pointerId, x:event.clientX, y:event.clientY, moving:false };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const point = start.current;
      if (!point || point.id !== event.pointerId) return;
      const nav = event.currentTarget;
      if (!point.moving) {
        const dx = Math.abs(point.x - event.clientX);
        const dy = Math.abs(point.y - event.clientY);
        if (dy > 8 && dy > dx) return reset(nav);
        if (dx < 8) return;
        point.moving = true;
        nav.setPointerCapture(point.id);
      }
      const { tabs, offset, index } = target(nav, event.clientX);
      nav.dataset.drag = "true";
      nav.style.setProperty("--dock-x", offset * 100 + "%");
      tabs.forEach((tab, i) => tab.toggleAttribute("data-hover-tab", i === index));
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) { reset(event.currentTarget); },
    onLostPointerCapture(event: PointerEvent<HTMLElement>) {
      if (event.target === event.currentTarget) reset(event.currentTarget);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const point = start.current;
      const nav = event.currentTarget;
      if (!point || point.id !== event.pointerId) return;
      reset(nav);
      if (!point.moving) return;
      suppress.current = Date.now() + 500;
      const rect = nav.getBoundingClientRect();
      if (event.clientY < rect.top - 24 || event.clientY > rect.bottom + 24 ||
          event.clientX < rect.left - 12 || event.clientX > rect.right + 12) return;
      const { tabs, index } = target(nav, event.clientX);
      tabs[index].click();
    },
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (event.detail && Date.now() < suppress.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
