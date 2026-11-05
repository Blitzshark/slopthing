import * as T from "three";
import { paintedBody } from "./body-model.js";
import { BODY_SHAPES, cleanAppearance } from "./appearance.js";
const $ = (id) => document.getElementById(id);
export class PaintEditor {
  constructor(saved, onSave) {
    this.value = cleanAppearance(saved);
    this.onSave = onSave;
    this.canvas = $("paint-canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    this.canvas.width = this.canvas.height = 128;
    this.ctx.fillStyle = this.value.color;
    this.ctx.fillRect(0, 0, 128, 128);
    this.history = [];
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    if (this.value.paint) {
      const image = new Image();
      image.onload = () => {
        this.ctx.drawImage(image, 0, 0, 128, 128);
        this.texture.needsUpdate = true;
      };
      image.src = this.value.paint;
    }
    this.renderer = new T.WebGLRenderer({
      canvas: $("paint-preview"),
      antialias: true,
      alpha: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.renderer.setSize(300, 300, false);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(36, 1, 0.1, 10);
    this.camera.position.set(1.9, 1.3, 3.1);
    this.camera.lookAt(0, 0.65, 0);
    this.scene.add(new T.HemisphereLight("#fff8e6", "#627e88", 2.6));
    const light = new T.DirectionalLight("#fff6e1", 2);
    light.position.set(2, 4, 3);
    this.scene.add(light);
    this.angle = 0.3;
    this.refresh();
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
      "#b5ad92",
      "#766d5b",
      "#ece5d4",
      "#526f51",
      "#345645",
      "#263d44",
      "#7c8789",
      "#a46c49",
      "#c29d71",
      "#e5b955",
      "#c35b50",
      "#6489b1",
      "#fff9e7",
      "#191f23",
    ];
    $("paint-palette").replaceChildren(
      ...colors.map((color) => {
        const b = document.createElement("button");
        b.style.background = color;
        b.setAttribute("aria-label", color);
        b.onclick = () => ($("brush-color").value = color);
        return b;
      }),
    );
    this.canvas.onpointerdown = (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      if (this.dropper) {
        const p = this.point(e),
          v = this.ctx.getImageData(
            Math.floor(p.x),
            Math.floor(p.y),
            1,
            1,
          ).data;
        $("brush-color").value =
          "#" +
          [...v]
            .slice(0, 3)
            .map((x) => x.toString(16).padStart(2, "0"))
            .join("");
        this.dropper = false;
        $("paint-dropper").classList.remove("selected");
        return;
      }
      this.remember();
      this.drawing = true;
      this.last = this.point(e);
      this.stroke(this.last, this.last);
    };
    this.canvas.onpointermove = (e) => {
      if (!this.drawing) return;
      const p = this.point(e);
      this.stroke(this.last, p);
      this.last = p;
    };
    this.canvas.onpointerup = this.canvas.onpointercancel = () =>
      (this.drawing = false);
    $("paint-fill").onclick = () => {
      this.remember();
      this.ctx.fillStyle = $("brush-color").value;
      this.ctx.fillRect(0, 0, 128, 128);
      this.value.color = $("brush-color").value;
      this.texture.needsUpdate = true;
    };
    $("paint-undo").onclick = () => {
      const data = this.history.pop();
      if (data) this.ctx.putImageData(data, 0, 0);
      this.texture.needsUpdate = true;
    };
    $("paint-clear").onclick = () => {
      this.remember();
      this.ctx.fillStyle = this.value.color;
      this.ctx.fillRect(0, 0, 128, 128);
      this.texture.needsUpdate = true;
    };
    $("paint-dropper").onclick = () => {
      this.dropper = !this.dropper;
      $("paint-dropper").classList.toggle("selected", this.dropper);
    };
    $("preview-turn").oninput = () => {
      this.angle = Number($("preview-turn").value);
    };
    $("paint-save").onclick = () => {
      this.value.paint = this.canvas.toDataURL("image/png");
      this.onSave({ ...this.value });
      $("paint-dialog").close();
    };
    const frame = () => {
      if ($("paint-dialog").open) {
        this.body.rotation.y = this.angle;
        this.renderer.render(this.scene, this.camera);
      }
      requestAnimationFrame(frame);
    };
    frame();
  }
  point(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(127, ((e.clientX - r.left) / r.width) * 128)),
      y: Math.max(0, Math.min(127, ((e.clientY - r.top) / r.height) * 128)),
    };
  }
  remember() {
    this.history.push(this.ctx.getImageData(0, 0, 128, 128));
    if (this.history.length > 25) this.history.shift();
  }
  stroke(a, b) {
    const x = this.ctx;
    x.strokeStyle = $("brush-color").value;
    x.lineWidth = Number($("brush-size").value);
    x.lineCap = "round";
    x.lineJoin = "round";
    x.beginPath();
    x.moveTo(a.x, a.y);
    x.lineTo(b.x + 0.001, b.y + 0.001);
    x.stroke();
    if ($("paint-mirror").checked) {
      x.beginPath();
      x.moveTo(128 - a.x, a.y);
      x.lineTo(128 - b.x + 0.001, b.y + 0.001);
      x.stroke();
    }
    this.texture.needsUpdate = true;
  }
  refresh() {
    if (this.body) {
      this.scene.remove(this.body);
      this.body.traverse((o) => o.material?.dispose());
    }
    this.body = paintedBody(this.value.shape, this.texture, this.value.color);
    this.scene.add(this.body);
    for (const b of document.querySelectorAll("[data-shape]"))
      b.classList.toggle("selected", b.dataset.shape === this.value.shape);
  }
  open() {
    $("paint-dialog").showModal();
    this.refresh();
  }
}
