"use client";

import { useEffect } from "react";

const selector = [
  ".dl-editorial-card",
  ".dl-v2-benefits article",
].join(", ");

export default function TiltExperience() {
  useEffect(() => {
    const preference = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    );

    const cards = Array.from(
      document.querySelectorAll<HTMLElement>(selector)
    );

    const cleanups = cards.map((card) => {
      let frame = 0;

      const reset = () => {
        cancelAnimationFrame(frame);
        card.classList.remove("dl-tilt-active");
        card.style.removeProperty("--dl-tilt-x");
        card.style.removeProperty("--dl-tilt-y");
        card.style.removeProperty("--dl-glare-x");
        card.style.removeProperty("--dl-glare-y");
      };

      const move = (event: PointerEvent) => {
        if (
          !preference.matches ||
          event.pointerType === "touch"
        ) {
          reset();
          return;
        }

        const bounds = card.getBoundingClientRect();

        const x = Math.max(
          0,
          Math.min(
            1,
            (event.clientX - bounds.left) / bounds.width
          )
        );

        const y = Math.max(
          0,
          Math.min(
            1,
            (event.clientY - bounds.top) / bounds.height
          )
        );

        cancelAnimationFrame(frame);

        frame = requestAnimationFrame(() => {
          card.classList.add("dl-tilt-active");

          card.style.setProperty(
            "--dl-tilt-x",
            `${(0.5 - y) * 12}deg`
          );

          card.style.setProperty(
            "--dl-tilt-y",
            `${(x - 0.5) * 12}deg`
          );

          card.style.setProperty(
            "--dl-glare-x",
            `${x * 100}%`
          );

          card.style.setProperty(
            "--dl-glare-y",
            `${y * 100}%`
          );
        });
      };

      card.classList.add("dl-tilt-card");

      card.addEventListener("pointermove", move);
      card.addEventListener("pointerleave", reset);
      card.addEventListener("pointercancel", reset);

      preference.addEventListener("change", reset);

      return () => {
        reset();
        card.classList.remove("dl-tilt-card");
        card.removeEventListener("pointermove", move);
        card.removeEventListener("pointerleave", reset);
        card.removeEventListener("pointercancel", reset);
        preference.removeEventListener("change", reset);
      };
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}