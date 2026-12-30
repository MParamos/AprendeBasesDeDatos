/**
 * Super Mario-style serpentine SVG level map with persistent compact strip,
 * anchored level inspection / Improvement Mode popover, and full panoramic modal.
 */

import {
  WORLDS,
  formatWorldLabel,
  getLevelById,
  getLevelsForWorld,
  getWorldById,
  type LevelManifestEntry,
} from "../../../shared/curriculumManifest";
import type { AttemptMode, LevelId, SessionProgressSnapshot } from "../domain/types";
import type { I18nStore } from "../i18n/i18nStore";
import { escapeHtml } from "./html";
import { renderStickFigureSvg } from "./stickFigure";

export interface MarioMapCallbacks {
  readonly onSelectLevel: (levelId: LevelId, mode: AttemptMode) => void;
}

export interface MarioMapController {
  render(snapshot: SessionProgressSnapshot): void;
  openFullMap(): void;
  closePopover(): void;
  highlightUnlockedNode(levelId: LevelId): void;
}

interface NodeCoords {
  readonly x: number;
  readonly y: number;
}

function getNodeIcon(kind: LevelManifestEntry["kind"], unlocked: boolean): string {
  if (!unlocked) return "🔒";
  if (kind === "challenge") return "🏆";
  if (kind === "sql_guided") return "💻";
  return "💡";
}

function buildCompactCoords(count: number): { width: number; height: number; points: NodeCoords[] } {
  const stepX = 116;
  const padX = 64;
  const width = Math.max(420, padX * 2 + Math.max(0, count - 1) * stepX);
  const height = 130;
  const points = Array.from({ length: count }, (_, idx) => ({
    x: padX + idx * stepX,
    y: idx % 2 === 0 ? 80 : 52,
  }));
  return { width, height, points };
}

function buildPanoramicCoords(count: number): { width: number; height: number; points: NodeCoords[] } {
  const perRow = 4;
  const colStep = 185;
  const rowStep = 116;
  const padX = 95;
  const padY = 64;
  const rows = Math.ceil(count / perRow);
  const cols = Math.min(perRow, count);
  const width = Math.max(460, padX * 2 + Math.max(0, cols - 1) * colStep);
  const height = padY * 2 + Math.max(0, rows - 1) * rowStep + 18;
  const points = Array.from({ length: count }, (_, idx) => {
    const row = Math.floor(idx / perRow);
    const colInRow = idx % perRow;
    const visualCol = row % 2 === 0 ? colInRow : perRow - 1 - colInRow;
    return {
      x: padX + visualCol * colStep,
      y: padY + row * rowStep + (colInRow % 2 === 0 ? 8 : -8),
    };
  });
  return { width, height, points };
}

function buildSmoothCurvePath(points: readonly NodeCoords[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return d;
}

function renderMiniStars(earned: number): string {
  return [1, 2, 3]
    .map(
      (idx) =>
        `<span class="mini-star${idx <= earned ? " is-earned" : ""}" aria-hidden="true">${idx <= earned ? "★" : "☆"}</span>`,
    )
    .join("");
}

function renderTrackHtml(
  levels: readonly LevelManifestEntry[],
  snapshot: SessionProgressSnapshot,
  i18n: I18nStore,
  panoramic: boolean,
  recentlyUnlockedId: LevelId | null,
): string {
  const lang = i18n.getLang();
  const layout = panoramic
    ? buildPanoramicCoords(levels.length)
    : buildCompactCoords(levels.length);
  const fullPath = buildSmoothCurvePath(layout.points);

  let doneCount = 0;
  for (let i = 0; i < levels.length - 1; i++) {
    if (snapshot.levels[levels[i]!.id].bestStars >= 1) {
      doneCount = i + 2;
    } else {
      break;
    }
  }
  const donePath = doneCount >= 2 ? buildSmoothCurvePath(layout.points.slice(0, doneCount)) : "";

  const nodesHtml = levels
    .map((level, idx) => {
      const pt = layout.points[idx]!;
      const state = snapshot.levels[level.id];
      const isCurrent = snapshot.currentLevelId === level.id;
      const isMastered = state.bestStars === 3;
      const isPassed = state.bestStars >= 1 && state.bestStars < 3;
      const isJustUnlocked = recentlyUnlockedId === level.id;
      const btnClasses = [
        "map-node-btn",
        level.kind === "challenge" ? "map-node-btn--challenge" : "",
        !state.unlocked ? "is-locked" : "",
        state.unlocked && state.bestStars === 0 ? "is-pending" : "",
        isPassed ? "is-passed" : "",
        isMastered ? "is-mastered" : "",
        isCurrent ? "is-current" : "",
        isJustUnlocked ? "is-just-unlocked" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const ariaLabel = state.unlocked
        ? i18n.t("map_node_unlocked_aria", {
            code: level.code,
            title: level.title[lang],
            stars: state.bestStars,
          })
        : i18n.t("map_node_locked_aria", {
            code: level.code,
            title: level.title[lang],
          });

      const markerLabel = snapshot.student
        ? `${snapshot.student.firstName} ${snapshot.student.lastName}`
        : i18n.t("map_you_are_here");
      const currentMarker = isCurrent
        ? `<span class="map-current-marker" title="${escapeHtml(markerLabel)}">${renderStickFigureSvg({ className: "map-stickman-svg", variant: "mini" })}<span class="map-current-label">${escapeHtml(markerLabel)}</span></span>`
        : "";

      const caption = panoramic
        ? `<span class="map-node-title-caption">${escapeHtml(level.title[lang])}</span>`
        : "";

      return `
        <div class="map-node-anchor" style="left:${pt.x}px;top:${pt.y}px;">
          ${currentMarker}
          <button
            type="button"
            class="${btnClasses}"
            data-level-node="${level.id}"
            aria-label="${escapeHtml(ariaLabel)}"
            title="${escapeHtml(`${level.code} · ${level.title[lang]}`)}"
            ${state.unlocked ? "" : "disabled"}
          >
            <span class="map-node-icon" aria-hidden="true">${getNodeIcon(level.kind, state.unlocked)}</span>
            <span class="map-node-code">${level.code}</span>
          </button>
          <div class="map-node-stars" aria-hidden="true">${renderMiniStars(state.bestStars)}</div>
          ${caption}
        </div>
      `;
    })
    .join("");

  return `
    <div class="serpentine-track" style="width:${layout.width}px;height:${layout.height}px;">
      <svg class="serpentine-svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" aria-hidden="true">
        <path class="serpentine-path-bg" d="${fullPath}" />
        ${donePath ? `<path class="serpentine-path-done" d="${donePath}" />` : ""}
      </svg>
      ${nodesHtml}
    </div>
  `;
}

export function mountMarioPathMap(
  stripContainer: HTMLElement,
  modalsRoot: HTMLElement,
  i18n: I18nStore,
  callbacks: MarioMapCallbacks,
): MarioMapController {
  // Anchored level popover portal
  const popover = document.createElement("div");
  popover.className = "map-popover is-hidden";
  popover.id = "mapNodePopover";
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-modal", "false");
  modalsRoot.appendChild(popover);

  // Full panoramic modal portal
  const fullMapModal = document.createElement("div");
  fullMapModal.className = "modal-overlay is-hidden";
  fullMapModal.id = "fullMapModal";
  fullMapModal.setAttribute("role", "dialog");
  fullMapModal.setAttribute("aria-modal", "true");
  fullMapModal.setAttribute("aria-labelledby", "fullMapModalTitle");
  modalsRoot.appendChild(fullMapModal);

  let latestSnapshot: SessionProgressSnapshot | null = null;
  let openPopoverLevelId: LevelId | null = null;
  let recentlyUnlockedId: LevelId | null = null;
  let unlockHighlightTimer: number | null = null;

  const closePopover = () => {
    openPopoverLevelId = null;
    popover.classList.add("is-hidden");
    popover.innerHTML = "";
  };

  const closeFullMap = () => {
    fullMapModal.classList.add("is-hidden");
  };

  const openPopoverForNode = (levelId: LevelId, anchorEl: HTMLElement) => {
    if (!latestSnapshot) return;
    const lang = i18n.getLang();
    const level = getLevelById(levelId);
    const state = latestSnapshot.levels[levelId];
    const isAlreadyCleared = state.bestStars >= 1;
    const typeLabel =
      level.kind === "challenge"
        ? i18n.t("map_node_type_challenge")
        : level.kind === "sql_guided"
          ? i18n.t("map_node_type_sql")
          : i18n.t("map_node_type_concept");

    const attemptsSummary =
      state.attempts.length === 0
        ? `<span>${escapeHtml(i18n.t("map_popover_no_attempts"))}</span>`
        : `<span>${escapeHtml(
            i18n.t("map_popover_attempts", { count: state.attempts.length }),
          )}</span>`;

    const attemptsListHtml =
      state.attempts.length > 0
        ? `<ul class="map-popover-attempts">${state.attempts
            .map(
              (a) =>
                `<li>${escapeHtml(
                  i18n.t("map_popover_attempt_item", { num: a.attemptNumber, stars: a.stars }),
                )}</li>`,
            )
            .join("")}</ul>`
        : "";

    const actionMode: AttemptMode = isAlreadyCleared ? "improve" : "initial";
    const actionLabel = isAlreadyCleared
      ? i18n.t("map_popover_replay_btn")
      : i18n.t("map_popover_enter_btn");

    popover.innerHTML = `
      <div class="map-popover-head">
        <div>
          <div class="map-popover-kicker">${escapeHtml(`${formatWorldLabel(level.worldId, lang)} · ${level.id} · ${typeLabel}`)}</div>
          <div class="map-popover-title">${escapeHtml(level.title[lang])}</div>
        </div>
        <button type="button" class="modal-close-btn" data-close-popover aria-label="${escapeHtml(i18n.t("map_popover_close_aria"))}">✕</button>
      </div>
      <p class="map-popover-desc">${escapeHtml(level.shortDesc[lang])}</p>
      <div class="map-popover-stats">
        <span>${escapeHtml(i18n.t("map_popover_best", { stars: state.bestStars }))}</span>
        ${attemptsSummary}
      </div>
      ${attemptsListHtml}
      ${
        isAlreadyCleared
          ? `<div class="map-popover-note">${escapeHtml(i18n.t("map_popover_improve_note"))}</div>`
          : ""
      }
      <button type="button" class="btn btn-primary btn-sm btn-block" data-popover-launch="${actionMode}">
        ${escapeHtml(actionLabel)}
      </button>
    `;

    popover.classList.remove("is-hidden");
    openPopoverLevelId = levelId;

    // Position popover near the clicked node while clamping cleanly inside the viewport.
    const rect = anchorEl.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();
    const margin = 12;
    const left = Math.min(
      Math.max(margin, rect.left + rect.width / 2 - popRect.width / 2),
      window.innerWidth - popRect.width - margin,
    );
    const fitsBelow = rect.bottom + 10 + popRect.height <= window.innerHeight - margin;
    const top = fitsBelow
      ? rect.bottom + 10
      : Math.max(margin, rect.top - popRect.height - 10);
    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;

    popover.querySelector("[data-close-popover]")?.addEventListener("click", closePopover);
    popover.querySelector("[data-popover-launch]")?.addEventListener("click", () => {
      closePopover();
      closeFullMap();
      callbacks.onSelectLevel(levelId, actionMode);
    });
  };

  const bindNodeButtons = (root: ParentNode) => {
    root.querySelectorAll<HTMLButtonElement>("[data-level-node]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const levelId = btn.dataset.levelNode as LevelId | undefined;
        if (!levelId || btn.disabled) return;
        if (openPopoverLevelId === levelId && !popover.classList.contains("is-hidden")) {
          closePopover();
          return;
        }
        openPopoverForNode(levelId, btn);
      });
    });
  };

  const renderFullMapContent = () => {
    if (!latestSnapshot) return;
    const lang = i18n.getLang();
    const selectedSet = new Set(latestSnapshot.selectedWorlds);
    const worldsHtml = WORLDS.filter((w) => selectedSet.has(w.id))
      .map((world) => {
        const levels = getLevelsForWorld(world.id);
        const earned = levels.reduce((sum, entry) => sum + latestSnapshot!.levels[entry.id].bestStars, 0);
        return `
          <section class="full-map-world-card">
            <div class="full-map-world-head">
              <div class="full-map-world-title">${world.icon} ${escapeHtml(formatWorldLabel(world.id, lang))} · ${escapeHtml(world.title[lang])}</div>
              <div class="full-map-world-stars">${escapeHtml(
                i18n.t("world_stars_ratio", { earned, total: world.maxStars }),
              )}</div>
            </div>
            <div class="mario-map-scroll">
              ${renderTrackHtml(levels, latestSnapshot!, i18n, true, recentlyUnlockedId)}
            </div>
          </section>
        `;
      })
      .join("");

    fullMapModal.innerHTML = `
      <div class="modal-card modal-card--full-map">
        <div class="modal-header">
          <div class="modal-header-row">
            <h2 class="modal-title" id="fullMapModalTitle">${escapeHtml(i18n.t("full_map_title"))}</h2>
            <button type="button" class="modal-close-btn" data-close-full-map aria-label="${escapeHtml(i18n.t("full_map_close_aria"))}">✕</button>
          </div>
          <div class="mparamos-line"></div>
        </div>
        <div class="modal-body">
          <div class="full-map-legend">
            <span class="map-legend-item"><span class="map-dot map-dot--locked"></span>${escapeHtml(i18n.t("full_map_legend_locked"))}</span>
            <span class="map-legend-item"><span class="map-dot map-dot--current"></span>${escapeHtml(i18n.t("full_map_legend_current"))}</span>
            <span class="map-legend-item"><span class="map-dot map-dot--passed"></span>${escapeHtml(i18n.t("full_map_legend_passed"))}</span>
            <span class="map-legend-item"><span class="map-dot map-dot--mastered"></span>${escapeHtml(i18n.t("full_map_legend_mastered"))}</span>
            <span class="map-legend-item">🏆 ${escapeHtml(i18n.t("full_map_legend_boss"))}</span>
          </div>
          ${worldsHtml}
        </div>
      </div>
    `;

    fullMapModal.querySelector("[data-close-full-map]")?.addEventListener("click", closeFullMap);
    bindNodeButtons(fullMapModal);
  };

  const render = (snapshot: SessionProgressSnapshot): void => {
    latestSnapshot = snapshot;
    const lang = i18n.getLang();
    const world = getWorldById(snapshot.selectedMapWorldId);
    const levels = getLevelsForWorld(world.id);
    stripContainer.setAttribute("aria-label", i18n.t("map_strip_aria"));

    stripContainer.innerHTML = `
      <div class="mario-map-header">
        <div class="mario-map-title-group">
          <span class="mario-map-world-label">${world.icon} ${escapeHtml(formatWorldLabel(world.id, lang))} · ${escapeHtml(world.title[lang])}</span>
          <span class="mario-map-world-sub">— ${escapeHtml(world.subtitle[lang])}</span>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="expandMapBtn">${escapeHtml(i18n.t("map_expand_btn"))}</button>
      </div>
      <div class="mario-map-scroll">
        ${renderTrackHtml(levels, snapshot, i18n, false, recentlyUnlockedId)}
      </div>
    `;

    stripContainer.querySelector("#expandMapBtn")?.addEventListener("click", () => {
      closePopover();
      renderFullMapContent();
      fullMapModal.classList.remove("is-hidden");
    });
    bindNodeButtons(stripContainer);

    if (!fullMapModal.classList.contains("is-hidden")) {
      renderFullMapContent();
    }
  };

  // Close popover on outside click or Escape key; close full map on backdrop or Escape.
  document.addEventListener("click", (event) => {
    if (popover.classList.contains("is-hidden")) return;
    const target = event.target as Node | null;
    if (target && !popover.contains(target)) {
      closePopover();
    }
  });
  fullMapModal.addEventListener("click", (event) => {
    if (event.target === fullMapModal) {
      closePopover();
      closeFullMap();
    }
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!popover.classList.contains("is-hidden")) {
        closePopover();
      } else if (!fullMapModal.classList.contains("is-hidden")) {
        closeFullMap();
      }
    }
  });

  return {
    render,
    openFullMap: () => {
      closePopover();
      renderFullMapContent();
      fullMapModal.classList.remove("is-hidden");
    },
    closePopover,
    highlightUnlockedNode: (levelId: LevelId) => {
      recentlyUnlockedId = levelId;
      if (unlockHighlightTimer !== null) {
        window.clearTimeout(unlockHighlightTimer);
      }
      if (latestSnapshot) {
        render(latestSnapshot);
      }
      unlockHighlightTimer = window.setTimeout(() => {
        recentlyUnlockedId = null;
        unlockHighlightTimer = null;
        if (latestSnapshot) {
          render(latestSnapshot);
        }
      }, 2200);
    },
  };
}
