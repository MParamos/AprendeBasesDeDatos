/**
 * Persistent world selector strip rendered above the serpentine level map.
 * Displays full localized world names (`Mundo 1` / `World 1` / `Monde 1`)
 * and filters to only the worlds included in the student's active itinerary.
 */

import {
  WORLDS,
  formatWorldLabel,
  getLevelById,
  getLevelsForWorld,
} from "../../../shared/curriculumManifest";
import type { SessionProgressSnapshot, WorldId } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import { escapeHtml } from "./html";

export function mountWorldMapBar(
  container: HTMLElement,
  i18n: I18nStore,
  onSelectWorld: (worldId: WorldId) => void,
): { render: (snapshot: SessionProgressSnapshot) => void } {
  const render = (snapshot: SessionProgressSnapshot): void => {
    const lang = i18n.getLang();
    const selectedSet = new Set<WorldId>(snapshot.selectedWorlds);
    const visibleWorlds = WORLDS.filter((w) => selectedSet.has(w.id));

    container.setAttribute("aria-label", i18n.t("world_bar_aria"));
    container.style.gridTemplateColumns = `repeat(${Math.max(1, visibleWorlds.length)}, minmax(168px, 1fr))`;

    container.innerHTML = visibleWorlds
      .map((world, idx) => {
        const levels = getLevelsForWorld(world.id);
        const earnedStars = levels.reduce(
          (sum, entry) => sum + snapshot.levels[entry.id].bestStars,
          0,
        );
        const unlocked = levels.some((entry) => snapshot.levels[entry.id].unlocked);
        const active = snapshot.selectedMapWorldId === world.id;
        const mastered = earnedStars === world.maxStars;
        const pct = Math.round((earnedStars / world.maxStars) * 100);
        const prevWorld = idx > 0 ? visibleWorlds[idx - 1]! : null;
        const prereqCode = prevWorld
          ? getLevelById(prevWorld.levelIds[prevWorld.levelIds.length - 1]!).code
          : "";
        const metaText = unlocked
          ? mastered
            ? `★ ${i18n.t("world_mastered_badge")}`
            : world.subtitle[lang]
          : `🔒 ${i18n.t("world_locked_hint", { prereq: `N${prereqCode}` })}`;

        const classes = [
          "world-tab-btn",
          active ? "is-active" : "",
          mastered ? "is-mastered" : "",
          !unlocked ? "is-locked" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <button
            type="button"
            class="${classes}"
            data-world-id="${world.id}"
            aria-pressed="${String(active)}"
            ${unlocked ? "" : "disabled"}
          >
            <div class="world-tab-top">
              <span class="world-tab-code">${world.icon} ${escapeHtml(formatWorldLabel(world.id, lang))}</span>
              <span class="world-tab-stars">${escapeHtml(
                i18n.t("world_stars_ratio", { earned: earnedStars, total: world.maxStars }),
              )}</span>
            </div>
            <div class="world-tab-title">${escapeHtml(world.title[lang])}</div>
            <div class="world-tab-progress" aria-hidden="true">
              <div class="world-tab-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="world-tab-meta">${escapeHtml(metaText)}</div>
          </button>
        `;
      })
      .join("");

    container.querySelectorAll<HTMLButtonElement>("[data-world-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const worldId = btn.dataset.worldId as WorldId | undefined;
        if (worldId && !btn.disabled) {
          onSelectWorld(worldId);
        }
      });
    });
  };

  return { render };
}
