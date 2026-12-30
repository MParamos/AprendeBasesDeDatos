/**
 * Persistent 5-world selector strip rendered above the serpentine level map.
 */

import { WORLDS, getLevelById, getLevelsForWorld } from "../../../shared/curriculumManifest";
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
    container.setAttribute("aria-label", i18n.t("world_bar_aria"));

    container.innerHTML = WORLDS.map((world) => {
      const levels = getLevelsForWorld(world.id);
      const earnedStars = levels.reduce(
        (sum, entry) => sum + snapshot.levels[entry.id].bestStars,
        0,
      );
      const firstLevel = levels[0]!;
      const unlocked = levels.some((entry) => snapshot.levels[entry.id].unlocked);
      const active = snapshot.selectedMapWorldId === world.id;
      const mastered = earnedStars === world.maxStars;
      const pct = Math.round((earnedStars / world.maxStars) * 100);
      const prereqLabel = firstLevel.prerequisiteLevelId
        ? getLevelById(firstLevel.prerequisiteLevelId).code
        : "";
      const metaText = unlocked
        ? mastered
          ? `★ ${i18n.t("world_mastered_badge")}`
          : world.subtitle[lang]
        : `🔒 ${i18n.t("world_locked_hint", { prereq: `N${prereqLabel}` })}`;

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
            <span class="world-tab-code">${world.icon} ${world.id}</span>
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
    }).join("");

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
