import * as T from 'three';
import type { Town } from './game';
import { chicken, lotModel, plaza, sails, village } from './houses';
import { field, track, trainPoint, works } from './layout';
import { phaseOf, restoredTown } from './revival';
import { Kit, paper, retire, trim } from './miniatures';
import { fieldModel, landscape, locomotive } from './valley';

const slope = .72, rise = Math.sqrt(1 - slope * slope);
const clamp = T.MathUtils.clamp;
export type Mode = 'farm' | 'rail' | 'place';
type Lens = { x: number; z: number; px: number; py: number; scale: number };
const axes: (keyof Lens)[] = ['x', 'z', 'px', 'py', 'scale'];
interface Journey { start: number; from: number; distance: number; duration: number; done: () => void }

function graphics(canvas: HTMLCanvasElement, antialias: boolean) {
  const gl = canvas.getContext('webgl2', { antialias, alpha: false, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) return null;
  // WebKit can return a discarded context on a quick relaunch. Three.js
  // requires a usable shader precision record before it can install its hooks.
  if (gl.getShaderPrecisionFormat(gl.VERTEX_SHADER, gl.HIGH_FLOAT)) return gl;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return null;
}

export class World {
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 180);
  private renderer: T.WebGLRenderer;
  private rotor: T.Group;
  private birds: T.Group[] = [];
  private yard = new T.Group();
  private crops: T.Group[] = [];
  private cropKeys: string[] = [];
  private construction?: T.Group;
  private skyline = '';
  private engine!: T.Group;
  private wagon!: T.Group;
  private smoke: T.Mesh[] = [];
  private train = 0;
  private trip?: Journey;
  private paused = false;
  private reduced = false;
  private frameId = 0;
  private lastFrame = 0;
  private lens: Lens = { x: 0, z: 0, px: 0, py: 0, scale: 0 };
  private goal = this.lens;
  private mode: Mode = 'farm';
  private pan = { x: 0, z: 0, zoom: 1 };
  private width = 0;
  private height = 0;
  private dirty = true;
  private suspended = false;
  private wideField = false;
  private tour = 0;
  private scaleLimit = 1.75;
  private anchorPoints: { el: HTMLElement; x: number; z: number; y: number; w: number; h: number }[] = [];

  constructor(private canvas: HTMLCanvasElement, private frame: HTMLElement) {
    let context = graphics(canvas, true);
    const light = !context;
    if (!context) {
      console.warn('Restarting the valley with a smaller graphics buffer.');
      const replacement = document.createElement('canvas');
      replacement.id = canvas.id;
      replacement.setAttribute('aria-hidden', 'true');
      canvas.replaceWith(replacement);
      this.canvas = replacement;
      context = graphics(replacement, false);
      if (!context) throw new Error('Graphics memory unavailable. Close other games and reload.');
      this.scaleLimit = 1;
    }
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, context });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.background = new T.Color(0x95cc58);
    this.scene.add(new T.HemisphereLight(0xfff9ec, 0xffe3ce, 1.85));
    const sun = new T.DirectionalLight(0xfff2da, 2.03);
    sun.position.set(-9, 16, 7);
    sun.castShadow = true;
    const shadowSize = light ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: .5, far: 48 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .028;
    sun.shadow.bias = -.00035;
    sun.shadow.radius = 2;
    this.scene.add(sun, sun.target, this.yard);
    landscape(this.scene, light ? 1536 : 3072);
    const town = new Kit();
    village(town);
    town.finish(this.scene);
    this.rotor = sails(this.yard);
    for (let i = 0; i < 3; ++i) {
      const bird = new Kit();
      chicken(bird, [trim, 0xffc358, paper][i]);
      this.birds.push(bird.finish(this.scene, false));
    }
    const puff = new T.IcosahedronGeometry(.5, 1);
    for (let i = 0; i < 4; i++) {
      const ball = new T.Mesh(puff, new T.MeshBasicMaterial({ color: 0xfff9e7, transparent: true, depthWrite: false }));
      this.smoke.push(ball);
      this.scene.add(ball);
    }
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this.canvas);
    observer.observe(frame);
    this.resize();
    document.addEventListener('visibilitychange', () => this.wake());
    this.canvas.addEventListener('webglcontextlost', () => {
      this.suspended = true;
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.suspended = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.wake();
    });
    window.addEventListener('pagehide', event => {
      if (event.persisted) return;
      this.suspended = true;
      clearTimeout(this.tour);
      cancelAnimationFrame(this.frameId);
      observer.disconnect();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    });
  }

  private resize() {
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    if (!width || !height) return;
    if (this.width !== width || this.height !== height) {
      this.width = width;
      this.height = height;
      // Avoid full 3x backing buffers on high-density tablets.
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.scaleLimit, Math.sqrt(2_250_000 / (width * height))));
      this.renderer.setSize(width, height, false);
    }
    this.reframe(true);
  }

  sync(town: Town, time: number, stopCount: number) {
    const motionChanged = this.reduced !== town.reduced;
    this.reduced = town.reduced;
    const wide = town.plots.length > 9;
    if (this.wideField !== wide) {
      this.wideField = wide;
      this.reframe();
    }
    const key = `${town.lots.join('.')}-${town.fairs}-${phaseOf(town.journey.level)}`;
    if (key !== this.skyline) {
      this.skyline = key;
      retire(this.construction);
      const kit = new Kit();
      town.lots.forEach((building, i) => lotModel(kit, i, building));
      plaza(kit, town.fairs);
      restoredTown(kit, town.journey.level);
      this.construction = kit.finish(this.scene);
      retire(this.engine);
      retire(this.wagon);
      locomotive(kit, false, town.fairs);
      this.engine = kit.finish(this.scene, false);
      locomotive(kit, true, town.fairs);
      this.wagon = kit.finish(this.scene, false);
      this.engine.scale.setScalar(.82);
      this.wagon.scale.setScalar(.76);
      this.renderer.shadowMap.needsUpdate = true;
      this.wake();
    }
    town.plots.forEach((plant, i) => {
      const stage = !plant ? 0 : plant.ready <= time ? 3 :
        Math.max(0, Math.floor(3 * (time - plant.planted) / (plant.ready - plant.planted)));
      const key = `${plant?.crop}:${plant?.watered}:${stage}`;
      if (this.cropKeys[i] === key) return;
      this.cropKeys[i] = key;
      retire(this.crops[i]);
      const kit = new Kit();
      fieldModel(kit, i, plant, stage);
      this.crops[i] = kit.finish(this.scene);
      this.renderer.shadowMap.needsUpdate = true;
      this.wake();
    });
    if (!this.trip && this.train !== town.rail.position / stopCount) {
      this.train = town.rail.position / stopCount;
      this.wake();
    }
    if (motionChanged) this.wake();
  }

  setMode(mode: Mode, paused: boolean) {
    this.mode = mode;
    this.paused = paused;
    this.reframe();
  }

  anchor(el: HTMLElement, x: number, z: number, y: number, w = 0, h = 0) {
    this.anchorPoints.push({ el, x, z, y, w, h });
  }

  clearAnchors() { this.anchorPoints = []; }

  positionAnchors() {
    const { scale } = this.lens;
    for (const { el, x, z, y, w, h } of this.anchorPoints) {
      const p = this.project(x, z, y);
      el.style.left = `${p.x.toFixed(1)}px`;
      el.style.top = `${p.y.toFixed(1)}px`;
      if (w) el.style.width = `${Math.max(44, w * scale)}px`;
      if (h) el.style.height = `${Math.max(44, h * scale)}px`;
    }
  }

  project(x: number, z: number, y = 0) {
    const l = this.lens;
    return { x: l.px + (x - l.x) * l.scale, y: l.py + ((z - l.z) * slope - y * rise) * l.scale };
  }

  plotAt(px: number, py: number) {
    let closest = -1, best = 1.01;
    for (let i = 0; i < this.crops.length; i++) {
      const p = this.project(...field(i), .42);
      const d = Math.hypot((px - p.x) / this.lens.scale, (py - p.y) / (this.lens.scale * slope));
      if (d < best) { best = d; closest = i; }
    }
    return closest;
  }

  home() {
    clearTimeout(this.tour);
    this.pan = { x: 0, z: 0, zoom: 1 };
    this.reframe();
  }

  visit(level: number) {
    const site = works[level];
    if (!site) { this.home(); return; }
    clearTimeout(this.tour);
    this.pan = { x: site[0], z: site[1] - 1, zoom: .95 };
    this.reframe();
    this.tour = window.setTimeout(() => this.home(), 3000);
  }

  zoom(factor: number, immediate = false) {
    if (this.mode !== 'farm') return;
    clearTimeout(this.tour);
    this.pan.zoom = clamp(this.pan.zoom * factor, .7, 2.05);
    this.reframe(immediate);
  }

  drag(dx: number, dy: number) {
    if (this.mode !== 'farm') return;
    clearTimeout(this.tour);
    this.pan.x = clamp(this.pan.x - dx / this.lens.scale, -9, 9);
    this.pan.z = clamp(this.pan.z - dy / this.lens.scale / slope, -13, 11);
    this.reframe(true);
  }

  private reframe(snap = false) {
    const r = this.frame.getBoundingClientRect();
    const portrait = r.width < r.height;
    const short = this.height < 540;
    const phone = this.width < 620;
    const wide = this.wideField;
    const horizontal = phone ? (wide ? 11.8 : 10.45) : portrait ? 17 : 20.4;
    const vertical = short ? 6.96 : 11.65;
    const farm = this.mode === 'farm';
    const scale = farm ? Math.min(r.width / horizontal, r.height / vertical) * this.pan.zoom :
      this.mode === 'rail' ? Math.min(r.width / 25.3, r.height / 14.84) :
      Math.min(r.width / 18.9, r.height / 10.8);
    this.goal = {
      x: farm ? this.pan.x + (wide ? .48 : phone ? -.45 : 0) : 0,
      z: farm ? this.pan.z + (short ? .52 : -.24) : this.mode === 'rail' ? -.45 : -1.58,
      px: r.left + r.width / 2, py: r.top + r.height / 2, scale: Math.max(8, scale)
    };
    if (snap || !this.lens.scale || this.reduced) this.lens = { ...this.goal };
    this.wake();
  }

  ride(from: number, distance: number, count: number, done: () => void) {
    this.trip = { from: from / count, distance: distance / count, start: performance.now(),
      duration: this.reduced ? 1 : 560 + distance * 254, done };
    this.wake();
  }

  private wake() {
    this.dirty = true;
    if (!this.suspended && !this.frameId && !document.hidden) this.frameId = requestAnimationFrame(this.draw);
  }

  private draw = (ms: number) => {
    this.frameId = 0;
    if (document.hidden || !this.engine) return;
    let easing = false;
    const delta = ms - this.lastFrame;
    if (!this.dirty && delta < 30 && !this.trip) {
      this.frameId = requestAnimationFrame(this.draw);
      return;
    }
    const blend = 1 - Math.exp(-Math.min(delta, 70) / 85);
    for (const key of axes) {
      const gap = this.goal[key] - this.lens[key];
      if (Math.abs(gap) < .003 || this.reduced) this.lens[key] = this.goal[key];
      else { this.lens[key] += gap * blend; easing = true; }
    }
    if (this.dirty || easing) {
      const { x, z, px, py, scale } = this.lens;
      this.camera.left = -px / scale;
      this.camera.right = (this.width - px) / scale;
      this.camera.top = py / scale;
      this.camera.bottom = (py - this.height) / scale;
      this.camera.position.set(x, slope * 65, z + rise * 65);
      this.camera.lookAt(x, 0, z);
      this.camera.updateProjectionMatrix();
      this.positionAnchors();
    }
    this.lastFrame = ms;
    this.dirty = easing;
    const t = this.reduced ? 0 : ms * .001;
    this.rotor.rotation.z = .48 - t * .47;
    this.birds.forEach((bird, i) => {
      bird.position.set(-5.48 + i * .51 + Math.sin(t * .94 + i * 3) * .26, 0, 4.35 - .38 * i + .38 * Math.cos(t * 1.3 + i));
      bird.rotation.y = Math.sin(t * .87 + i) * 2.1;
      bird.rotation.z = Math.sin(t * 3 + i) * .17;
      bird.scale.setScalar(i === 1 ? .76 : 1.01);
    });
    if (this.trip) {
      const j = this.trip, f = Math.min(1, (ms - j.start) / j.duration);
      this.train = j.from + j.distance * (.5 - Math.cos(Math.PI * f) * .5);
      if (f >= 1) {
        this.train %= 1;
        this.trip = undefined;
        j.done();
      }
    }
    const move = (part: T.Group, fraction: number) => {
      const p = trainPoint(fraction), q = trainPoint(fraction + .001);
      part.position.set(p.x, .112, p.z);
      part.rotation.y = Math.atan2(p.z - q.z, q.x - p.x);
    };
    move(this.engine, this.train);
    move(this.wagon, this.train - 1.76 / track.getLength());
    this.smoke.forEach((ball, i) => {
      const f = (t * .63 + i * .25) % 1;
      ball.position.copy(this.engine.position);
      ball.position.x += Math.cos(this.engine.rotation.y) * (.56 - f * f * 1.02);
      ball.position.z -= Math.sin(this.engine.rotation.y) * (.56 - f * f * 1.02);
      ball.position.y += 1.66 + f * 1.85;
      ball.scale.setScalar(.19 + .65 * f);
      if (ball.material instanceof T.MeshBasicMaterial) ball.material.opacity = (1 - f) * .86;
      ball.visible = !this.reduced;
    });
    this.renderer.render(this.scene, this.camera);
    if (!this.frameId && (easing || this.trip || (!this.paused && !this.reduced)))
      this.frameId = requestAnimationFrame(this.draw);
  };
}
