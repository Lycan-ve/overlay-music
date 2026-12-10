import { TIKFINITY_ENABLED, TIKFINITY_WS_URL } from "./config.mjs";

export function tikfinityStatusPayload(tikfinityState, tikfinityEvents) {
  const events = [...tikfinityEvents.entries()]
    .map(([name, seen]) => ({ name, count: seen.count, lastAt: seen.lastAt }))
    .sort((a, b) => b.lastAt - a.lastAt)
    .slice(0, 20);
  return {
    enabled: TIKFINITY_ENABLED,
    url: TIKFINITY_WS_URL,
    connected: tikfinityState.connected,
    lastEventAt: tikfinityState.lastEventAt,
    lastSongAt: tikfinityState.lastSongAt,
    events,
  };
}
