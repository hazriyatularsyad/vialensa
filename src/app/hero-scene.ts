import {
  CanvasTexture, DoubleSide, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Shape, ShapeGeometry, SRGBColorSpace, WebGLRenderer,
} from "three";

/* Photos leave a guest's phone one by one and hang themselves into one painting.
   One world unit is one CSS pixel at z = 0, so everything lines up with the HTML underneath. */

const INTRO = 0.35, FLIGHT = 1.35, LAUNCHES = 2.4; // seconds
const GAP = 5, EDGE = 2; // px between photos, and of white print edge
const FOV = 32;
const ink = 0x000000, side = 0x4a4946, print = 0xe7e5e4;

const box = (e: Element, root: DOMRect) => {
  const r = e.getBoundingClientRect();
  return { w: r.width, h: r.height, x: r.left - root.left + r.width / 2 - root.width / 2, y: root.height / 2 - (r.top - root.top) - r.height / 2 };
};

function rounded(w: number, h: number, r: number) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** The part of an image that `object-fit: cover`, zoomed in on a point, would show, as UV edges. */
function cover(image: HTMLImageElement, w: number, h: number, { x, y, zoom }: Focus) {
  const scale = zoom * Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const u = w / scale / image.naturalWidth, v = h / scale / image.naturalHeight;
  return { u0: (1 - u) * x, u, v0: (1 - v) * (1 - y), v };
}

type Tile = { mesh: Mesh; home: [number, number]; at: number; seed: number[]; lift: number };
type Parts = { root: HTMLElement; canvas: HTMLCanvasElement; wall: HTMLElement; phone: HTMLElement; painting: HTMLImageElement; screen: HTMLImageElement; focus: Focus };
export type Focus = { x: number; y: number; zoom: number };

export function startHero({ root, canvas, wall: wallBox, phone: phoneBox, painting, screen, focus }: Parts, scrolled: () => number) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 50, 6000);
  const texture = (image: HTMLImageElement) => {
    // three.js sizes an <img> by its place in the page, not by its pixels; a canvas has only one size.
    const pixels = document.createElement("canvas");
    pixels.width = image.naturalWidth;
    pixels.height = image.naturalHeight;
    pixels.getContext("2d")!.drawImage(image, 0, 0, pixels.width, pixels.height);
    const t = new CanvasTexture(pixels);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  };
  const maps = [texture(painting), texture(screen)];
  const photo = new MeshBasicMaterial({ map: maps[0], side: DoubleSide });
  const mono = photo.clone(); // some guests shoot in "Mono"
  mono.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11)));"); };
  const paper = new MeshBasicMaterial({ color: print, side: DoubleSide });
  const glass = new MeshBasicMaterial({ map: maps[1] });
  const body = [new MeshBasicMaterial({ color: ink }), new MeshBasicMaterial({ color: side })];

  const wall = new Group(), phone = new Group();
  scene.add(wall, phone);
  let tiles: Tile[] = [], from = { x: 0, y: 0 }, size = { w: 1, h: 1 }, width = 0;

  const empty = (group: Group) => { group.traverse((o) => o instanceof Mesh && o.geometry.dispose()); group.clear(); };

  function layout() {
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    size = { w: r.width, h: r.height };
    // shortcut: 2x is enough on any phone; raising it costs fill rate for nothing visible.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.position.z = r.height / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
    camera.updateProjectionMatrix();

    const w = box(wallBox, r), p = box(phoneBox, r);
    empty(wall); empty(phone);
    wall.position.set(w.x, w.y, 0);
    phone.position.set(p.x, p.y, 0);
    from = { x: p.x - w.x, y: p.y - w.y + p.h * 0.1 };

    const cols = Math.max(4, Math.round(w.w / 105)), rows = Math.max(4, Math.round(w.h / 105));
    const tw = w.w / cols, th = w.h / rows, uv = cover(painting, w.w, w.h, focus);
    const count = cols * rows;
    tiles = Array.from({ length: count }, (_, i) => {
      const c = i % cols, row = Math.floor(i / cols);
      const g = new PlaneGeometry(tw - GAP - EDGE * 2, th - GAP - EDGE * 2);
      const at = g.attributes.uv;
      for (let k = 0; k < at.count; k++) at.setXY(k, uv.u0 + ((c + at.getX(k)) / cols) * uv.u, uv.v0 + ((rows - 1 - row + at.getY(k)) / rows) * uv.v);
      const seed = [12.9898, 78.233, 37.719, 4.581].map((n) => { const s = Math.sin((i + 1) * n) * 43758.5453; return s - Math.floor(s); });
      const mesh = new Mesh(g, seed[3] < 0.13 ? mono : photo);
      const back = new Mesh(new PlaneGeometry(tw - GAP, th - GAP), paper);
      back.position.z = -1;
      mesh.add(back);
      wall.add(mesh);
      return { mesh, home: [(c + 0.5) * tw - w.w / 2, w.h / 2 - (row + 0.5) * th] as [number, number], at: 0, seed, lift: 0 };
    });
    // Launch order is shuffled, so the painting is guessed before it is finished.
    [...tiles].sort((a, b) => a.seed[0] - b.seed[0]).forEach((t, i) => { t.at = INTRO + (i / count) * LAUNCHES; });

    const radius = 18, depth = 14;
    const shell = new Mesh(new ExtrudeGeometry(rounded(p.w, p.h, radius), { depth, bevelEnabled: false }), body);
    shell.position.z = -depth;
    const face = new ShapeGeometry(rounded(p.w - 8, p.h - 8, radius - 4));
    const f = face.attributes.uv;
    for (let k = 0; k < f.count; k++) f.setXY(k, f.getX(k) / (p.w - 8) + 0.5, f.getY(k) / (p.h - 8) + 0.5);
    const glassMesh = new Mesh(face, glass);
    glassMesh.position.z = 1;
    phone.add(shell, glassMesh);
  }

  const pointer = { x: 0, y: 0, on: 0 }, eased = { x: 0, y: 0, on: 0, scroll: 0 };
  let began = 0, frame = 0, last = 0, visible = true;

  /** Draws one frame and says whether anything is still moving. */
  function draw(now: number) {
    began ||= now;
    const time = (now - began) / 1000, step = 1 - Math.exp(-Math.min(now - last, 50) / 110);
    last = now;
    let moving = time < INTRO + LAUNCHES + FLIGHT;
    const targets = { x: pointer.x, y: pointer.y, on: pointer.on, scroll: scrolled() };
    for (const k of ["x", "y", "on", "scroll"] as const) {
      eased[k] += (targets[k] - eased[k]) * step;
      if (Math.abs(targets[k] - eased[k]) > 0.001) moving = true;
    }
    const lean = eased.on, nx = eased.x / size.w, ny = eased.y / size.h; // -0.5 to 0.5
    wall.rotation.set(-ny * 0.12 * lean, nx * 0.16 * lean, 0);

    let recoil = 0;
    const s = eased.scroll;
    for (const t of tiles) {
      const raw = MathUtils.clamp((time - t.at) / FLIGHT, 0, 1);
      const e = 1 - (1 - raw) ** 3, arc = Math.sin(Math.PI * Math.min(e, 1));
      const [a, b, c, d] = t.seed;
      if (raw > 0 && raw < 0.2) recoil = Math.max(recoil, 1 - raw / 0.2);
      t.mesh.visible = raw > 0;

      // Photos near the pointer lift off the wall toward it.
      const px = eased.x - wall.position.x - t.home[0], py = eased.y - wall.position.y - t.home[1];
      const near = raw === 1 ? Math.exp(-(px * px + py * py) / 16000) * eased.on : 0;

      // Scrolling away sends them toward the visitor, never left over the headline.
      const out = s * (0.35 + b * 0.9);
      t.mesh.position.set(
        MathUtils.lerp(from.x, t.home[0], e) + arc * (a - 0.35) * size.w * 0.12 + out * (a - 0.15) * 420,
        MathUtils.lerp(from.y, t.home[1], e) + arc * (b - 0.35) * size.h * 0.4 + out * (c - 0.3) * 420,
        MathUtils.lerp(120, 0, e) + arc * (160 + c * 460) + near * 60 + out * 420,
      );
      t.mesh.rotation.set((1 - e) * (b - 0.5) * 3 - near * py * 0.003 + out * (b - 0.5) * 1.6, (1 - e) * (c - 0.5) * 3 + near * px * 0.003 + out * (c - 0.5) * 1.6, (1 - e) * (a - 0.5) * 4 + (c - 0.5) * 0.06 + out * (d - 0.5) * 1.4); // hung by hand, so never quite straight
      t.mesh.scale.setScalar(MathUtils.lerp(0.25, 1, e));
    }
    const settle = Math.min(time / 0.8, 1);
    phone.rotation.set(-0.04 * settle - ny * 0.3 * lean, 0.3 * settle + nx * 0.45 * lean, 0.03 * settle);
    phone.position.z = 110 * settle - recoil * 14 + s * 160;
    renderer.render(scene, camera);
    return moving;
  }

  const loop = (now: number) => { frame = visible && draw(now) ? requestAnimationFrame(loop) : 0; };
  /** Starts the loop again after it came to rest. */
  const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(loop); } };

  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return; // a finger is scrolling, not pointing
    const r = root.getBoundingClientRect();
    pointer.x = e.clientX - r.left - r.width / 2;
    pointer.y = r.height / 2 - (e.clientY - r.top);
    pointer.on = 1;
    wake();
  };
  const leave = () => { pointer.on = 0; wake(); };
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerleave", leave);
  const resized = new ResizeObserver(() => {
    const r = root.getBoundingClientRect();
    if (r.width === width && r.height === size.h) return;
    width = r.width;
    layout();
    wake();
  });
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });

  layout();
  width = size.w;
  last = performance.now();
  frame = requestAnimationFrame(loop);
  resized.observe(root);
  seen.observe(root);

  return {
    wake,
    stop() {
      cancelAnimationFrame(frame);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      resized.disconnect();
      seen.disconnect();
      empty(wall); empty(phone);
      [photo, mono, paper, glass, ...body, ...maps].forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}
