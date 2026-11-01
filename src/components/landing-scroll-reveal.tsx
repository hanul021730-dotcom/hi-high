"use client";

import { useEffect } from "react";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function LandingScrollReveal() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".landing-page");
    if (!page || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = Array.from(page.querySelectorAll<HTMLElement>("[data-reveal]"));
    const cards = items.filter((item) => item.dataset.reveal === "card");
    let frame = 0;

    const update = () => {
      frame = 0;
      const viewportHeight = window.innerHeight;
      const start = viewportHeight * 0.94;

      for (const item of items) {
        const rect = item.getBoundingClientRect();
        const end = viewportHeight * (item.dataset.reveal === "card" ? 0.48 : 0.7);
        let progress = rect.bottom <= 0 ? 1 : clamp((start - rect.top) / (start - end));

        if (item.dataset.reveal === "card") {
          progress = clamp((progress - (cards.indexOf(item) % 3) * 0.055) / 0.89);
        }

        item.style.setProperty("--reveal-opacity", Math.pow(progress, 0.7).toFixed(3));
        item.style.setProperty("--reveal-y", `${((1 - progress) * 48).toFixed(1)}px`);
      }
    };

    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    page.classList.add("is-scroll-ready");
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
      page.classList.remove("is-scroll-ready");
    };
  }, []);

  return null;
}
