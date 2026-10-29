import { rollSkin, skinById } from "./cosmetics.js";
import { skinCard } from "./skin-card.js";
export function reelItems(weapon, winner, random = Math.random) {
  const items = Array.from({ length: 42 }, () =>
    rollSkin(Math.min(9999, Math.floor(random() * 10000)), weapon),
  );
  const index = 35;
  items[index] = skinById(winner);
  if (!items[index]) throw Error("Invalid server reward");
  return { items, index };
}
export function createCrateReel({ onTick = () => {} } = {}) {
  const viewport = document.getElementById("crate-reel-window"),
    track = document.getElementById("crate-reel-track"),
    skip = document.getElementById("skip-crate-reel");
  let animation = null;
  skip.onclick = () => animation?.finish();
  return {
    skip: () => animation?.finish(),
    async spin(weapon, reward) {
      const { items, index } = reelItems(weapon, reward.item);
      track.replaceChildren(...items.map((s) => skinCard(weapon, s)));
      viewport.hidden = false;
      skip.hidden = false;
      viewport.classList.remove("revealed");
      const stride = 168,
        width = viewport.clientWidth || 600,
        end = width / 2 - 80 - index * stride;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      animation = track.animate(
        [
          { transform: "translateX(0px)" },
          { transform: `translateX(${end}px)` },
        ],
        {
          duration: reduced ? 150 : 4600,
          easing: "cubic-bezier(.12,.75,.12,1)",
          fill: "forwards",
        },
      );
      let previous = -1;
      const tick = () => {
        if (!animation || animation.playState === "finished") return;
        const x = new DOMMatrixReadOnly(getComputedStyle(track).transform).m41,
          cell = Math.floor(-x / stride);
        if (cell !== previous) {
          previous = cell;
          onTick();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      try {
        await animation.finished;
      } catch {}
      viewport.classList.add("revealed");
      track.children[index]?.classList.add("winner");
      skip.hidden = true;
      animation = null;
    },
  };
}
