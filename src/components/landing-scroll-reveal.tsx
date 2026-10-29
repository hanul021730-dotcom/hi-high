"use client";

import { useEffect } from "react";

export function LandingScrollReveal() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".landing-page");
    if (!page) return;
    if (!window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = page.querySelectorAll<HTMLElement>("[data-reveal]");
    const revealVisible = () => {
      const lowerEdge = window.innerHeight * 0.9;
      for (const item of items) {
        if (item.classList.contains("is-revealed")) continue;
        const rect = item.getBoundingClientRect();
        if (rect.top < lowerEdge && rect.bottom > 0) item.classList.add("is-revealed");
      }
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -10% 0px" });

    page.classList.add("is-reveal-ready");
    items.forEach((item) => observer.observe(item));
    window.addEventListener("scroll", revealVisible, { passive: true });
    window.addEventListener("resize", revealVisible);
    revealVisible();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", revealVisible);
      window.removeEventListener("resize", revealVisible);
      page.classList.remove("is-reveal-ready");
    };
  }, []);

  return null;
}
