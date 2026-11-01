// The server checks its own clock; the client draws the same timeline.
export const CHECK_DURATION = 1.8;
export const CHECK_WIDTH = 0.22;
export function checkPosition(check, time) {
  return (time - check.startsAt) / check.duration;
}
export function checkHit(check, time) {
  const p = checkPosition(check, time);
  return p >= check.zoneStart && p <= check.zoneStart + check.zoneWidth;
}
