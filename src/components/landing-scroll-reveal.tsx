"use client";

import { useEffect } from "react";

export function LandingScrollReveal() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>(".landing-page");
    if (!page || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = page.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

    page.classList.add("is-reveal-ready");
    items.forEach((item) => observer.observe(item));

    return () => {
      observer.disconnect();
      page.classList.remove("is-reveal-ready");
    };
  }, []);

  return null;
}
