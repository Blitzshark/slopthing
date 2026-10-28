export function canSpectate(state, self) {
  return !!(
    state?.mode === "classic" &&
    self?.active &&
    self.hp <= 0 &&
    state.phase !== "results"
  );
}
export function spectatorTargets(state, self) {
  if (!canSpectate(state, self)) return [];
  return state.players
    .filter((p) => p.id !== self.id && p.team === self.team && p.hp > 0)
    .sort((a, b) => a.id.localeCompare(b.id));
}
export function selectSpectator(state, self, id, step = 0) {
  const targets = spectatorTargets(state, self);
  if (!targets.length) return null;
  const index = targets.findIndex((p) => p.id === id);
  return targets[
    ((index < 0 ? 0 : index) + step + targets.length) % targets.length
  ];
}
