/**
 * RAM-only multi-tab detector using `BroadcastChannel` (zero storage/cookies).
 * Uses lightweight heartbeat pings with TTL pruning so crashed, force-closed,
 * and standard-closed peer tabs all clear the warning reliably.
 */

import type { I18nStore } from "../i18n/i18nStore";

const CHANNEL_NAME = "aprende-bd-tab-guard";
const HEARTBEAT_INTERVAL_MS = 600;
const PEER_TTL_MS = 1600;

interface TabSignalMessage {
  readonly type: "hello" | "ack" | "ping" | "bye";
  readonly tabId: string;
  readonly target?: string;
}

export interface MultiTabGuardController {
  render(): void;
  close(): void;
}

function generateEphemeralTabId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function mountMultiTabGuard(
  stageLayout: HTMLElement,
  i18n: I18nStore,
): MultiTabGuardController {
  const banner = document.createElement("div");
  banner.id = "multiTabBanner";
  banner.className = "multitab-banner is-hidden";
  banner.setAttribute("role", "alert");
  stageLayout.insertBefore(banner, stageLayout.firstChild);

  const peerLastSeenMs = new Map<string, number>();
  const tabId = generateEphemeralTabId();

  const render = () => {
    banner.textContent = i18n.t("multitab_warning");
    banner.classList.toggle("is-hidden", peerLastSeenMs.size === 0);
  };

  if (typeof BroadcastChannel === "undefined") {
    render();
    return {
      render,
      close: () => banner.remove(),
    };
  }

  const channel = new BroadcastChannel(CHANNEL_NAME);

  const handleMessage = (event: MessageEvent<unknown>) => {
    const data = event.data as Partial<TabSignalMessage> | null;
    if (!data || typeof data.tabId !== "string" || data.tabId === tabId) return;

    if (data.type === "hello") {
      peerLastSeenMs.set(data.tabId, Date.now());
      channel.postMessage({ type: "ack", tabId, target: data.tabId } satisfies TabSignalMessage);
      render();
    } else if (data.type === "ack") {
      if (!data.target || data.target === tabId) {
        peerLastSeenMs.set(data.tabId, Date.now());
        render();
      }
    } else if (data.type === "ping") {
      peerLastSeenMs.set(data.tabId, Date.now());
      render();
    } else if (data.type === "bye") {
      peerLastSeenMs.delete(data.tabId);
      render();
    }
  };

  const announceBye = () => {
    try {
      channel.postMessage({ type: "bye", tabId } satisfies TabSignalMessage);
    } catch {
      // Channel may already be closed during teardown.
    }
  };

  const heartbeatTimer = window.setInterval(() => {
    try {
      channel.postMessage({ type: "ping", tabId } satisfies TabSignalMessage);
    } catch {
      // Ignore closed channel errors during teardown.
    }
    const now = Date.now();
    let pruned = false;
    for (const [peerId, lastSeen] of peerLastSeenMs) {
      if (now - lastSeen > PEER_TTL_MS) {
        peerLastSeenMs.delete(peerId);
        pruned = true;
      }
    }
    if (pruned) {
      render();
    }
  }, HEARTBEAT_INTERVAL_MS);

  channel.addEventListener("message", handleMessage);
  window.addEventListener("pagehide", announceBye);
  window.addEventListener("beforeunload", announceBye);

  channel.postMessage({ type: "hello", tabId } satisfies TabSignalMessage);
  render();

  return {
    render,
    close: () => {
      window.clearInterval(heartbeatTimer);
      announceBye();
      channel.removeEventListener("message", handleMessage);
      window.removeEventListener("pagehide", announceBye);
      window.removeEventListener("beforeunload", announceBye);
      channel.close();
      banner.remove();
    },
  };
}
