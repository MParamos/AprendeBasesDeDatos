/**
 * Minimal zero-dependency UI script for the Aprende Bases de Datos static
 * GitHub Pages documentation (zero cookies, zero tracking, zero external CDNs).
 */
document.addEventListener("DOMContentLoaded", () => {
  const INTEGRITY_NOTICES = {
    es: {
      aria: "Aviso de trabajo sin IA",
      text: "Haz toda la actividad a mano y sin usar IA: si no lo trabajas tú, el aprendizaje no será el mismo. Si estás en clase y tienes dudas, pregúntale a Miguel.",
    },
    en: {
      aria: "No-AI learning notice",
      text: "Complete the entire activity by hand without using AI—otherwise your learning will not be the same. If you are in class and get stuck, ask Miguel.",
    },
    fr: {
      aria: "Avis de travail sans IA",
      text: "Réalisez toute l'activité à la main et sans IA : sinon, l'apprentissage ne sera pas le même. Si vous êtes en classe et avez un doute, demandez à Miguel.",
    },
  };

  const contentBody = document.querySelector(".content-body");
  if (contentBody && !document.getElementById("docsIntegrityBanner")) {
    const rawLang = (document.documentElement.lang || "en").toLowerCase().slice(0, 2);
    const copy = INTEGRITY_NOTICES[rawLang] || INTEGRITY_NOTICES.en;
    const banner = document.createElement("aside");
    banner.id = "docsIntegrityBanner";
    banner.className = "docs-integrity-banner";
    banner.setAttribute("role", "note");
    banner.setAttribute("aria-label", copy.aria);
    banner.textContent = "✋ " + copy.text;
    contentBody.insertBefore(banner, contentBody.firstChild);
  }

  const menuBtn = document.querySelector(".mobile-menu-btn");
  const nav = document.getElementById("mobile-nav");
  if (!menuBtn || !nav) return;

  menuBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const isOpen = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (
      nav.classList.contains("open") &&
      target instanceof Node &&
      !nav.contains(target) &&
      target !== menuBtn
    ) {
      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    }
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    });
  });
});
