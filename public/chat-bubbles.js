import * as THREE from "/vendor/three.js";

export function createChatBubbles(layer) {
  const messages = new Map(),
    point = new THREE.Vector3();
  function remove(id) {
    for (const bubble of messages.get(id) || []) bubble.element.remove();
    messages.delete(id);
  }
  return {
    add(message) {
      const element = document.createElement("div");
      element.className = "chat-bubble";
      element.textContent = message.text;
      element.setAttribute("aria-label", `${message.name}: ${message.text}`);
      element.hidden = true;
      layer.append(element);
      const bubbles = messages.get(message.id) || [];
      bubbles.push({ element, expires: performance.now() + 7000 });
      while (bubbles.length > 3) bubbles.shift().element.remove();
      messages.set(message.id, bubbles);
    },
    clear() {
      for (const id of messages.keys()) remove(id);
    },
    update(camera, actors, listener, selfId, showSelf) {
      camera.updateMatrixWorld();
      const now = performance.now();
      for (const [id, bubbles] of messages) {
        while (bubbles[0]?.expires <= now) bubbles.shift().element.remove();
        const actor = actors.get(id);
        if (!bubbles.length || !actor) {
          remove(id);
          continue;
        }
        point.set(actor.x, (actor.y || 0) + 2.7, actor.z);
        const nearby =
          listener &&
          Math.hypot(actor.x - listener.x, actor.z - listener.z) < 32;
        point.project(camera);
        const visible =
          nearby &&
          (id !== selfId || showSelf) &&
          point.z > -1 &&
          point.z < 1 &&
          Math.abs(point.x) < 1 &&
          Math.abs(point.y) < 1;
        let height = 0;
        for (const bubble of [...bubbles].reverse()) {
          bubble.element.hidden = !visible;
          if (!visible) continue;
          bubble.element.style.left = `${(point.x * 0.5 + 0.5) * innerWidth}px`;
          bubble.element.style.top = `${(-point.y * 0.5 + 0.5) * innerHeight - height}px`;
          height += bubble.element.offsetHeight + 7;
        }
      }
    },
  };
}
