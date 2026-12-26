"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore, type PointerEvent, type CSSProperties, type ReactNode } from "react";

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

type DockProps = {
  label: string;
  active: number;
  children: ReactNode;
  onMore?: () => void;
};

export function GlassDock({ label, active, children, onMore }: DockProps) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLOutputElement>(null);
  const press = useRef<{id:number; x:number; y:number; moving:boolean} | null>(null);
  const block = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  function paint(index:number, moving:boolean) {
    const nav = ref.current;
    if (!nav) return;
    nav.toggleAttribute("data-moving", moving);
    nav.style.setProperty("--slot", String(index));
    const tabs = nav.querySelectorAll<HTMLElement>("a,button");
    tabs.forEach((el, i) => el.toggleAttribute("data-lit", i === Math.round(index)));
    if (status.current) {
      status.current.textContent = moving
        ? "V22 · Dragging to " + tabs[Math.round(index)]?.textContent
        : "V22 · Controls ready";
    }
  }
  useEffect(() => {
    paint(active,false);
    return () => window.clearTimeout(timer.current);
  }, [active]);

  function cancel() {
    if (press.current?.moving) block.current = Date.now()+500;
    press.current = null;
    paint(active,false);
  }
  function position(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const width = (bounds.width - 12) / 5;
    return Math.max(0, Math.min(4, (event.clientX - bounds.left - 6) / width - .5));
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    window.clearTimeout(timer.current);
    block.current = 0;
    press.current = {id:event.pointerId, x:event.clientX, y:event.clientY, moving:false};
    const target = (event.target as Element).closest("a,button") ?? event.currentTarget;
    if (target.setPointerCapture) {
      try { target.setPointerCapture(event.pointerId); } catch { /* Pointer ended early. */ }
    }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const p = press.current;
    if (!p || p.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX-p.x);
    const dy = Math.abs(event.clientY-p.y);
    if (!p.moving && dy > 12 && dy > dx) {
      block.current = Date.now()+500;
      cancel();
      return;
    }
    if (!p.moving && dx < 5) return;
    p.moving = true;
    paint(position(event),true);
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const p = press.current;
    if (!p || p.id !== event.pointerId) return;
    move(event);
    press.current = null;
    if (!p.moving) return;
    block.current = Date.now()+500;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientY < box.top-28 || event.clientY > box.bottom+28 ||
        event.clientX < box.left-18 || event.clientX > box.right+18) return cancel();
    const index = Math.round(position(event));
    const tab = event.currentTarget.querySelectorAll<HTMLElement>("a,button")[index];
    paint(index,false);
    timer.current = window.setTimeout(() => paint(active,false), 1500);
    if (tab?.tagName === "BUTTON") { onMore?.(); return; }
    const path = tab?.getAttribute("href");
    if (path?.startsWith("/") && !path.startsWith("//")) router.push(path);
  }
  return (
    <>
      <output id="dayloop-check" ref={status}>V22 · Waiting for JavaScript</output>
      <div role="navigation" aria-label={label} className="d20dock" ref={ref}
        style={{ "--slot": active } as CSSProperties}
        onPointerDownCapture={start} onPointerMoveCapture={move} onPointerUpCapture={release}
        onPointerCancelCapture={cancel}
        onLostPointerCapture={e => { if (press.current?.id === e.pointerId) cancel(); }}
        onDragStart={e => e.preventDefault()}
        onClickCapture={e => {
          if (e.detail > 0 && Date.now() < block.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}>
        <i aria-hidden="true" />
        {children}
      </div>
    </>
  );
}
