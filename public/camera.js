// Camera height ignores small grounded solver corrections. No gait, impact shake,
// sprint FOV kick, body roll, or procedural walk oscillation enters this function.
export function followHeight(
  previous,
  target,
  { grounded = false, ragdoll = false, dt = 1 / 60, teleport = false } = {},
) {
  if (!Number.isFinite(previous) || teleport) return target;
  if (!ragdoll && Math.abs(target - previous) < 0.1) return previous;
  return (
    previous + (target - previous) * (1 - Math.exp(-(grounded ? 7 : 12) * dt))
  );
}
