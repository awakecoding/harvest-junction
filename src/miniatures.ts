import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type Point = [number, number, number];
export type Site = [number, number];
export const tau = Math.PI * 2;
export const paper = 0xfff2cc, trim = 0xfffbec, wood = 0xb76936, bark = 0x78402c;
export const cherry = 0xe54532, tile = 0xb63229, honey = 0xffb72f, glass = 0x285475;
export const teal = 0x197686, leaf = 0x5fa633, lime = 0xbade43;

const triangle = new T.Shape();
triangle.moveTo(-.5, -.5);
triangle.lineTo(.5, -.5);
triangle.lineTo(0, .5);
triangle.closePath();
const shapes = {
  box: new T.BoxGeometry(),
  soft: new RoundedBoxGeometry(1, 1, 1, 1, .12),
  ball: new T.IcosahedronGeometry(.5, 1),
  bush: new T.DodecahedronGeometry(.5, 0),
  gem: new T.OctahedronGeometry(.5),
  drum: new T.CylinderGeometry(.5, .5, 1, 12),
  trunk: new T.CylinderGeometry(.32, .5, 1, 9),
  cone: new T.ConeGeometry(.5, 1, 9),
  gable: new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5),
  rim: new T.TorusGeometry(.43, .07, 5, 18),
  shadow: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
};
type Shape = keyof typeof shapes;
const paint = new T.MeshLambertMaterial();
const up = new T.Vector3(0, 1, 0);
let shade: T.MeshBasicMaterial | undefined;

function shadowPaint() {
  if (shade) return shade;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#1e3006aa');
  g.addColorStop(.65, '#21411b52');
  g.addColorStop(1, '#21411b00');
  pen.fillStyle = g;
  pen.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  shade = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  return shade;
}

// Group the little painted parts by shape instead of issuing a draw per petal,
// fence post or shingle. Geometry and paint are shared across rebuilds.
export class Kit {
  private frame = new T.Matrix4();
  private parts = new Map<Shape, { transform: T.Matrix4; color: number }[]>();

  at(x: number, y: number, z: number, yaw: number, draw: () => void, scale = 1) {
    const old = this.frame;
    const local = new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(scale, scale, scale));
    this.frame = old.clone().multiply(local.setPosition(x, y, z));
    draw();
    this.frame = old;
  }

  private put(shape: Shape, color: number, position: T.Vector3, rotation: T.Quaternion, scale: T.Vector3) {
    const transform = new T.Matrix4().compose(position, rotation, scale).premultiply(this.frame);
    const bucket = this.parts.get(shape);
    if (bucket) bucket.push({ transform, color });
    else this.parts.set(shape, [{ transform, color }]);
  }

  part(shape: Shape, color: number, x: number, y: number, z: number,
       w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.put(shape, color, new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(w, h, d));
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0) {
    this.part('box', color, x, y, z, w, h, d, 0, 0, rz);
  }

  ball(color: number, x: number, y: number, z: number, w: number, h = w, d = w) {
    this.part('ball', color, x, y, z, w, h, d);
  }

  shade(x: number, z: number, w: number, d: number, y = .025) {
    this.part('shadow', 0xffffff, x, y, z, w, 1, d);
  }

  beam(color: number, a: Point, b: Point, diameter: number, depth = diameter) {
    const start = new T.Vector3(...a);
    const delta = new T.Vector3(...b).sub(start);
    const length = delta.length();
    this.put('box', color, start.addScaledVector(delta, .5),
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()), new T.Vector3(diameter, length, depth));
  }

  finish(parent: T.Object3D, casts = true) {
    const group = new T.Group();
    for (const [shape, parts] of this.parts) {
      const mesh = new T.InstancedMesh(shapes[shape], shape === 'shadow' ? shadowPaint() : paint, parts.length);
      mesh.castShadow = casts && shape !== 'shadow';
      mesh.receiveShadow = shape !== 'shadow';
      const pigment = new T.Color();
      parts.forEach(({ transform, color }, i) => {
        mesh.setMatrixAt(i, transform);
        mesh.setColorAt(i, pigment.setHex(color));
      });
      group.add(mesh);
    }
    parent.add(group);
    this.parts.clear();
    return group;
  }
}

export function retire(group: T.Group | undefined) {
  if (!group) return;
  group.traverse(child => { if (child instanceof T.InstancedMesh) child.dispose(); });
  group.removeFromParent();
}

export function dice(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function fence(k: Kit, a: Site, b: Site, n: number, color = 0xffe5ac) {
  for (let i = 0; i <= n; i++) {
    const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
    k.box(color, x, .31, z, .14, .62, .14);
    k.box(0xfff6e4, x, .63, z, .155, .07, .155);
  }
  for (const y of [.23, .47]) k.beam(color, [a[0], y, a[1]], [b[0], y, b[1]], .086);
}

export function flowers(k: Kit, x: number, z: number, color: number, size = 1) {
  k.at(x, 0, z, x * z, () => {
    k.part('bush', 0x639c36, 0, .125, 0, .54, .32, .48);
    for (const [a, b, h] of [[-.15, .05, .29], [.15, .1, .25], [0, -.1, .37]]) {
      k.part('bush', color, a, h, b, .18, .14, .17);
      k.part('bush', honey, a, h + .055, b + .05, .075, .075, .075);
    }
  }, size);
}

export function tree(k: Kit, x: number, z: number, size: number, variety: number) {
  k.at(x, 0, z, x * z, () => {
    k.shade(.05, 0, 2.3, 2.1);
    k.part('trunk', bark, 0, .58, 0, .34, 1.28, .34);
    if (variety === 0) {
      k.part('cone', 0x226b55, 0, 1.31, 0, 1.95, 1.85, 1.95);
      k.part('cone', 0x329061, 0, 1.97, 0, 1.5, 1.7, 1.5, 0, .31);
      k.part('cone', 0x6bb453, 0, 2.51, 0, 1.07, 1.42, 1.07);
    } else {
      const colors = [[0x409838, 0x91c731, 0xafd641], [0x1d884f, 0x45af4d, 0x89c747],
        [0xd66f27, 0xed9626, 0xffbc38], [0xe77169, 0xff9181, 0xffb5a0]][variety - 1];
      k.beam(wood, [0, .62, 0], [.43, 1.25, 0], .16);
      k.part('bush', colors[0], 0, 1.52, 0, 2, 1.88, 1.82);
      k.part('ball', colors[1], -.29, 1.91, .15, 1.54, 1.76, 1.55);
      k.part('bush', colors[1], .54, 1.68, -.16, 1.32, 1.3, 1.38);
      k.part('bush', colors[2], .12, 2.38, -.14, 1.3, 1.15, 1.23);
      if (variety === 1) {
        for (let i = 0; i < 8; ++i) {
          k.ball(0xfd4725, Math.sin(i * 2.4) * .87, 1.48 + i % 3 * .34, Math.cos(i * 2.4) * .83, .23);
        }
      }
    }
  }, size);
}

export function hay(k: Kit, x: number, z: number, yaw = 0) {
  k.at(x, 0, z, yaw, () => {
    k.shade(0, 0, 1.3, .84);
    k.part('soft', 0xf6b52a, 0, .27, 0, .88, .55, .58);
    for (const side of [-.23, .23]) k.box(0xbb7025, side, .27, 0, .055, .58, .59);
    for (let i = 0; i < 4; i++) k.box(0xffda4d, .1, .558, i * .11 - .17, .54, .02, .025);
  });
}
