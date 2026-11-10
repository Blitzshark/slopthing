import * as T from "three";
import { BODY_SHAPES, cleanAppearance } from "./appearance.js";
const $ = (id) => document.getElementById(id);
function hsv(h, s, v) {
  const c = v * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = v - c;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g] = [c, x];
  else if (h < 120) [r, g] = [x, c];
  else if (h < 180) [g, b] = [c, x];
  else if (h < 240) [g, b] = [x, c];
  else if (h < 300) [r, b] = [x, c];
  else [r, b] = [c, x];
  return [r, g, b].map((n) => Math.round((n + m) * 255));
}
function hex(rgb) {
  return (
    "#" +
    rgb
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
      .join("")
  );
}
export class PaintEditor {
  constructor(saved, onSave, view) {
    this.value = cleanAppearance(saved);
    this.onSave = onSave;
    this.view = view;
    this.isOpen = false;
    this.canvas = $("paint-canvas");
    this.canvas.width = this.canvas.height = 128;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    this.ctx.fillStyle = this.value.color;
    this.ctx.fillRect(0, 0, 128, 128);
    this.history = [];
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.mode = "brush";
    this.angle = 0;
    this.distance = 2.5;
    this.height = 0.2;
    if (this.value.paint) {
      const image = new Image();
      image.onload = () => {
        this.ctx.drawImage(image, 0, 0, 128, 128);
        this.texture.needsUpdate = true;
      };
      image.src = this.value.paint;
    }
    $("body-shapes").replaceChildren(
      ...Object.entries(BODY_SHAPES).map(([id, s]) => {
        const b = document.createElement("button");
        b.textContent = s.name;
        b.dataset.shape = id;
        b.onclick = () => {
          this.value.shape = id;
          this.refresh();
        };
        return b;
      }),
    );
    const colors = [
      "#f3f4f1",
      "#d8cfb9",
      "#b5ad92",
      "#766d5b",
      "#526f51",
      "#345645",
      "#263d44",
      "#7c8789",
      "#a46c49",
      "#c29d71",
      "#b75548",
      "#6489b1",
      "#d7b44c",
      "#1d2227",
    ];
    $("paint-palette").replaceChildren(
      ...colors.map((color) => {
        const b = document.createElement("button");
        b.style.background = color;
        b.setAttribute("aria-label", color);
        b.onclick = () => this.setColor(color);
        return b;
      }),
    );
    this.drawWheel();
    const wheel = $("color-wheel");
    const pick = (e) => {
      const r = wheel.getBoundingClientRect(),
        x = ((e.clientX - r.left) / r.width) * 144 - 72,
        y = ((e.clientY - r.top) / r.height) * 144 - 72,
        h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
        s = Math.min(1, Math.hypot(x, y) / 69);
      this.hue = h;
      this.saturation = s;
      this.setColor(hex(hsv(h, s, Number($("brush-value").value))), false);
    };
    wheel.onpointerdown = (e) => {
      wheel.setPointerCapture(e.pointerId);
      this.wheelDown = true;
      pick(e);
    };
    wheel.onpointermove = (e) => {
      if (this.wheelDown) pick(e);
    };
    wheel.onpointerup = wheel.onpointercancel = () => (this.wheelDown = false);
    $("brush-value").oninput = () =>
      this.setColor(
        hex(
          hsv(
            this.hue || 0,
            this.saturation || 0,
            Number($("brush-value").value),
          ),
        ),
        false,
      );
    $("brush-color").oninput = () => this.setColor($("brush-color").value);
    $("paint-hex").onchange = () => {
      if (/^#[0-9a-f]{6}$/i.test($("paint-hex").value))
        this.setColor($("paint-hex").value);
    };
    for (const id of ["paint-red", "paint-green", "paint-blue"])
      $(id).oninput = () =>
        this.setColor(
          hex(
            ["paint-red", "paint-green", "paint-blue"].map((id) =>
              Number($(id).value),
            ),
          ),
        );
    $("paint-fill").onclick = () => this.fill();
    $("paint-undo").onclick = () => this.undo();
    $("paint-clear").onclick = () => {
      this.remember();
      this.ctx.fillStyle = "#f3f4f1";
      this.ctx.fillRect(0, 0, 128, 128);
      this.texture.needsUpdate = true;
    };
    $("paint-dropper").onclick = () => {
      this.mode = this.mode === "dropper" ? "brush" : "dropper";
      $("paint-dropper").classList.toggle("selected", this.mode === "dropper");
    };
    $("paint-save").onclick = () => this.close(true);
    $("paint-close").onclick = () => this.close(true);
    this.setColor("#526f51");
    const canvas = view.canvas;
    canvas.addEventListener("pointerdown", (e) => {
      if (!this.isOpen) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      if (e.button === 2) {
        this.turning = { x: e.clientX, y: e.clientY };
        return;
      }
      if (this.mode === "dropper") {
        this.setColor(view.sampleColor(e.clientX, e.clientY));
        this.mode = "brush";
        $("paint-dropper").classList.remove("selected");
        return;
      }
      const p = view.paintTargetAt(e.clientX, e.clientY);
      if (p) {
        this.remember();
        this.drawing = true;
        this.last = p;
        this.stroke(p, p);
      } else this.turning = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.isOpen) return;
      if (this.turning) {
        this.angle -= (e.clientX - this.turning.x) * 0.008;
        this.height = Math.max(
          -0.5,
          Math.min(0.65, this.height + (e.clientY - this.turning.y) * 0.004),
        );
        this.turning = { x: e.clientX, y: e.clientY };
        this.updateCamera();
        return;
      }
      if (!this.drawing) return;
      const p = view.paintTargetAt(e.clientX, e.clientY);
      if (p) {
        if (this.last && Math.hypot(p.x - this.last.x, p.y - this.last.y) < 48)
          this.stroke(this.last, p);
        else this.stroke(p, p);
      }
      this.last = p;
    });
    const stop = () => {
      this.drawing = false;
      this.turning = null;
      this.last = null;
    };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!this.isOpen) return;
        e.preventDefault();
        this.distance = Math.max(
          1.25,
          Math.min(4, this.distance + e.deltaY * 0.002),
        );
        this.updateCamera();
      },
      { passive: false },
    );
    canvas.addEventListener("contextmenu", (e) => {
      if (this.isOpen) e.preventDefault();
    });
  }
  setColor(color, convert = true) {
    $("brush-color").value = color;
    $("paint-hex").value = color;
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    ["paint-red", "paint-green", "paint-blue"].forEach(
      (id, i) => ($(id).value = rgb[i]),
    );
    if (convert) {
      const [r, g, b] = rgb.map((v) => v / 255),
        max = Math.max(r, g, b),
        min = Math.min(r, g, b),
        d = max - min;
      this.hue = d
        ? max === r
          ? 60 * (((g - b) / d) % 6)
          : max === g
            ? 60 * ((b - r) / d + 2)
            : 60 * ((r - g) / d + 4)
        : 0;
      if (this.hue < 0) this.hue += 360;
      this.saturation = max ? d / max : 0;
      $("brush-value").value = max;
    }
    this.drawWheel();
  }
  drawWheel() {
    const c = $("color-wheel"),
      ctx = c.getContext("2d"),
      im = ctx.createImageData(144, 144);
    for (let y = 0; y < 144; y++)
      for (let x = 0; x < 144; x++) {
        const dx = x - 72,
          dy = y - 72,
          s = Math.hypot(dx, dy) / 69,
          i = (y * 144 + x) * 4;
        if (s > 1) continue;
        const color = hsv(
          ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
          s,
          1,
        );
        im.data.set([...color, 255], i);
      }
    ctx.putImageData(im, 0, 0);
    if (this.hue !== undefined) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        72 + Math.cos((this.hue * Math.PI) / 180) * this.saturation * 69,
        72 + Math.sin((this.hue * Math.PI) / 180) * this.saturation * 69,
        4,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }
  remember() {
    this.history.push(this.ctx.getImageData(0, 0, 128, 128));
    if (this.history.length > 30) this.history.shift();
  }
  undo() {
    const data = this.history.pop();
    if (data) {
      this.ctx.putImageData(data, 0, 0);
      this.texture.needsUpdate = true;
    }
  }
  fill() {
    this.remember();
    this.ctx.fillStyle = $("brush-color").value;
    this.ctx.fillRect(0, 0, 128, 128);
    this.value.color = $("brush-color").value;
    this.texture.needsUpdate = true;
  }
  stroke(a, b) {
    const c = this.ctx;
    c.strokeStyle = $("brush-color").value;
    c.lineWidth = Number($("brush-size").value);
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x + 0.001, b.y + 0.001);
    c.stroke();
    if ($("paint-mirror").checked) {
      c.beginPath();
      c.moveTo(128 - a.x, a.y);
      c.lineTo(128 - b.x + 0.001, b.y + 0.001);
      c.stroke();
    }
    this.texture.needsUpdate = true;
  }
  refresh() {
    for (const b of document.querySelectorAll("[data-shape]"))
      b.classList.toggle("selected", b.dataset.shape === this.value.shape);
    if (this.view.painting) this.view.painting.shape = this.value.shape;
  }
  updateCamera() {
    if (this.view.painting)
      Object.assign(this.view.painting, {
        angle: this.angle,
        distance: this.distance,
        height: this.height,
      });
  }
  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.previousMenus = ["main-menu", "lobby-panel"].map((id) => [
      id,
      $(id).hidden,
    ]);
    for (const [id] of this.previousMenus) $(id).hidden = true;
    document.body.classList.add("painting");
    $("paint-dialog").hidden = false;
    this.view.beginPainting(this.value, this.texture);
    this.angle = this.view.painting.angle;
    this.distance = 2.5;
    this.updateCamera();
    this.refresh();
  }
  close(save = true, restore = true) {
    if (!this.isOpen) return;
    if (save) {
      this.value.paint = this.canvas.toDataURL("image/png");
      this.onSave({ ...this.value });
    }
    this.isOpen = false;
    this.drawing = false;
    this.turning = null;
    this.view.endPainting();
    $("paint-dialog").hidden = true;
    document.body.classList.remove("painting");
    if (restore)
      for (const [id, hidden] of this.previousMenus) $(id).hidden = hidden;
  }
}
