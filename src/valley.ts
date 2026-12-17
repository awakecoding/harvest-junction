import * as T from 'three';
import { house } from './houses';
import { brook, field, fieldAngle, track, trainPoint } from './layout';
import { Kit, bark, cherry, dice, fence, flowers, glass, hay, honey, lime, paper, tau, teal,
  tree, trim, wood, type Site } from './miniatures';
import type { Plant } from './game';

const edge = 64;
const colors = [0xff8581, 0xffcd3c, 0xfffbe1, 0xff7b95, 0xc497ff];
const water = brook.getPoints(256);
const nearWater = (x: number, z: number, r: number) =>
  water.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);

function meadow(resolution: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = resolution;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(canvas.width / edge, canvas.height / edge);
  ctx.fillStyle = '#95cf52';
  ctx.fillRect(-32, -32, edge, edge);
  const rnd = dice(742);
  const oval = (x: number, z: number, w: number, h: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(x, z, w, h, rnd() * .6, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  };
  for (let i = 0; i < 3100; ++i) {
    oval((rnd() - .5) * edge, (rnd() - .5) * edge, .2 + rnd() * 2.2, .2 + rnd() * 1.4,
      ['#e3ed682e', '#489f5520', '#62b34329', '#dfeb602c'][i % 4]);
  }
  for (let i = 0; i < 29000; ++i) {
    const x = (rnd() - .5) * edge, z = (rnd() - .5) * edge;
    ctx.fillStyle = i % 2 ? '#438c392e' : '#edfa8194';
    ctx.fillRect(x, z, .05 + rnd() * .11, .04 + rnd() * .05);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * 40 - 20, z = rnd() * 42 - 21;
    for (const a of [-.065, .055]) {
      ctx.beginPath();
      ctx.moveTo(x, z); ctx.lineTo(x + a * 1.65, z - .13); ctx.lineTo(x + a * .35, z + .015);
      ctx.fillStyle = i % 3 ? '#548f3366' : '#e4fb75';
      ctx.fill();
    }
  }
  const line = (points: T.Vector3[], layers: [string, number][]) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.z);
    for (const [color, width] of layers) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  };
  const lanes: { curve: T.CatmullRomCurve3; width: number }[] = [];
  const path = (points: Site[], width = 1.02) => {
    lanes.push({ curve: new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z))), width });
  };
  path([[-22, 5], [-14, -.04], [-9, -1], [-6.9, -.42], [-4.55, .41], [-3.4, 3.15],
    [-1.78, 4.34], [1.58, 5.62], [5.18, 6.04], [7.25, 5.92], [11, 3.8], [22, 4]]);
  path([[-5.5, .1], [-4.1, -.25], [-3.54, -2.24], [-2.84, -3.34], [.68, -2.56],
    [3.91, -1.36], [5.86, 1.03], [5.39, 2.7], [4.43, 4.76], [4.12, 6.16]], .89);
  path([[3.8, -1.3], [4.31, -3.05], [3.78, -5.61], [2.51, -7.57], [2.6, -11.16], [4.37, -16.4], [12, -26]], .96);
  path([[-8.38, -4.33], [-5.22, -4.6], [-2.92, -3.85], [-1.77, -4.35]], .8);
  path([[-4.72, 1.21], [-5.17, 3.16], [-5.76, 4.64], [-4.05, 5.24], [-2.27, 4.19]], .67);
  path([[.13, 5.28], [.72, 7.2], [1.72, 9.36], [1.52, 13.4], [4, 16.5], [2, 22.4], [-4, 32]]);
  // Layer all verges before the paving so junctions join without a seam.
  for (const { curve, width } of lanes)
    line(curve.getPoints(110), [['#98bd4a', width + .22], ['#dfa763', width + .075]]);
  for (const { curve, width } of lanes) line(curve.getPoints(110), [['#f6cc83', width]]);
  for (const { curve, width } of lanes) {
    line(curve.getPoints(110), [['#f9d896', width * .73]]);
    for (let i = 0; i < curve.getLength() * 3; ++i) {
      const p = curve.getPoint(rnd());
      oval(p.x + (rnd() - .5) * width, p.z + (rnd() - .5) * width, rnd() * .131, .053, i % 2 ? '#eab670' : '#ffe4ac');
    }
  }
  // Watercolor contours are baked into a single, mipmapped surface.
  line(water, [['#78b449', 2.97], ['#d89b59', 2.52], ['#ffdc88', 2.37], ['#abf2ce', 2.16],
    ['#56dacf', 2.01], ['#32c5cf', 1.64], ['#28b5cd', 1.1], ['#25b0ca', .65]]);
  for (let i = 0; i < 1330; ++i) {
    const p = brook.getPointAt(rnd());
    oval(p.x + (rnd() - .5) * 1.83, p.z + (rnd() - .5) * 1.81, rnd() * .22 + .014, .028, i % 3 ? '#9bf6e974' : '#17a6c370');
  }
  line(track.getPoints(300), [['#799d3a44', 1.27], ['#a07750', 1.06], ['#b99a75', .96]]);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function rails(k: Kit) {
  const count = Math.ceil(track.getLength() / .32);
  for (let i = 0; i < count; i++) {
    const a = i / count, p = trainPoint(a), q = trainPoint((i + 1) / count);
    const angle = Math.atan2(q.x - p.x, q.z - p.z);
    const angleNext = Math.atan2(track.getTangentAt((i + 1) / count).x, track.getTangentAt((i + 1) / count).z);
    const bridge = nearWater(p.x, p.z, 1.35);
    k.at(p.x, 0, p.z, angle, () => {
      if (bridge) k.box(i % 2 ? wood : 0xc67c47, 0, .05, 0, 1.42, .145, .32);
      k.box(i % 4 ? 0x855039 : 0x76402f, 0, .12, 0, .91, .096, .175);
      if (i % 2 && bridge) {
        for (const s of [-1, 1]) {
          k.box(bark, .65 * s, .27, 0, .125, .56, .12);
          k.box(paper, .65 * s, .565, 0, .135, .072, .135);
          k.box(wood, .65 * s, .42, .32, .08, .08, .7);
        }
      }
    });
    for (const offset of [-.256, .256]) {
      k.beam(0x4d5057,
        [p.x + Math.cos(angle) * offset, .2, p.z - Math.sin(angle) * offset],
        [q.x + Math.cos(angleNext) * offset, .2, q.z - Math.sin(angleNext) * offset], .072);
    }
  }
}

function footbridge(k: Kit) {
  k.at(1.57, 0, 10.89, 0, () => {
    for (let i = -6; i <= 6; i++) {
      const y = .27 - (i / 6) ** 2 * .19;
      k.box(i % 2 ? 0xe69e55 : 0xd48d4c, 0, y, .25 * i, 1.58, .12, .233);
      for (const x of [-.72, .72]) {
        if (i % 3 === 0) k.box(bark, x, y + .26, i * .25, .14, .68, .14);
        k.box(0xbe6936, x, y + .56, i * .25, .14, .13, .285);
      }
    }
  });
}

export function landscape(scene: T.Scene, resolution: number) {
  const floor = new T.Mesh(new T.PlaneGeometry(edge, edge), new T.MeshLambertMaterial({ map: meadow(resolution) }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const k = new Kit();
  rails(k);
  footbridge(k);
  const rnd = dice(928847);
  for (const [x, z, yaw, top] of [
    [-4, -11, .42, cherry],
    [-13.4, 3.24, .5, teal], [-12.5, -3.7, .55, cherry], [13.64, -.83, -.55, cherry],
    [-3, 15.16, -.66, 0xe68b32], [-.14, 15.71, -.37, cherry], [7.15, 13.72, .23, teal]
  ]) k.at(x, 0, z, yaw, () => house(k, paper, top), .78 + rnd() * .22);

  for (let i = 0; i < 198; i++) {
    const x = rnd() * 43 - 21.5, z = rnd() * 47 - 23.5;
    if ((Math.abs(x) < 12 && Math.abs(z) < 12.8) || nearWater(x, z, 1.85) || (z > 9 && x > -5 && x < 5 && z < 17)) continue;
    const v = rnd();
    tree(k, x, z, .55 + rnd() * 1.04, v < .45 ? 0 : v < .7 ? 2 : v < .89 ? 1 : v < .96 ? 3 : 4);
  }
  for (const [x, z, size, v] of [
    [-9.3, -7.61, 1, 0], [-8.45, -8.51, 1.32, 0], [-7.6, -9.26, .93, 1],
    [-2.89, -7.11, .8, 4], [.06, -7.04, .68, 0], [4.71, -7.19, .83, 1],
    [6.95, -6.08, .99, 0], [7.24, -3.29, .68, 4], [3.25, -4.99, .6, 1],
    [-8.11, -2.48, .78, 1], [-8.58, 3.17, .76, 4], [-7.5, 5.42, .63, 2],
    [-4.96, 6.29, .68, 1], [6.79, 2.02, .58, 2], [7.8, 2.1, .67, 1],
    [-8.76, 8.32, .87, 0], [-7.41, 8.83, .93, 2], [-5.8, 9.51, .8, 1],
    [4.02, 8.91, .7, 4], [10.85, 5.94, .84, 0], [11.52, 4.45, 1.05, 2],
    [-10.63, -5.09, 1.19, 0], [-11.35, -2.24, 1.11, 1], [-10.82, 3.19, .99, 0],
    [-11.68, 4.6, 1.22, 2], [-2.3, 13.3, .97, 2], [5.68, 11.19, .83, 0]
  ]) tree(k, x, z, size, v);
  for (let i = 0; i < 68; ++i) {
    const z = (i % 2 ? 1 : -1) * (19 + rnd() * 11);
    const x = (i % 4 < 2 ? -1 : 1) * (3.8 + rnd() * 11);
    if (!nearWater(x, z, 1.84)) tree(k, x, z, .7 + rnd() * 1.21, i % 3);
  }
  for (let i = 0; i < 200; i++) {
    const t = rnd(), p = brook.getPointAt(t), tan = brook.getTangentAt(t);
    const s = (rnd() < .5 ? 1 : -1) * (rnd() * .34 + 1.09);
    const x = p.x + tan.z * s, z = p.z - tan.x * s;
    if (Math.abs(x) < 11.6 && z < 8.1 && z > -8.9 || (x > .4 && x < 2.85)) continue;
    if (i % 4 === 0) flowers(k, x, z, colors[i % 5]);
    else k.part('bush', i % 2 ? 0xa5b7a6 : 0xc1cbb0, x, .09, z, .21 + rnd() * .64, .14 + rnd() * .56, .2 + rnd() * .49);
  }
  for (let i = 0; i < 85; i++) {
    const a = rnd() * tau, x = Math.cos(a) * (8.37 + rnd() * .89), z = Math.sin(a) * (6.18 + rnd() * .68);
    if (!nearWater(x, z, 1.43) && Math.abs(z) > 1.35 && Math.abs(x) > 1.18) {
      flowers(k, x, z, colors[i % colors.length], .72 + rnd() * .56);
    }
  }
  for (const [x, z] of [[-3.6, -.74], [-3.3, -1.32], [2.92, -1.45], [1.8, 5.04], [4.91, 2.98], [-3.3, 4.19], [-.02, -3.82], [-4.82, 1.67]]) {
    flowers(k, x, z, colors[Math.floor(rnd() * colors.length)]);
    flowers(k, x + .39, z + .17, trim, .71);
  }
  k.at(-11.4, 0, 7.6, .59, () => {
    fence(k, [-2.15, 1.48], [2.1, 1.48], 5);
    for (let i = 0; i < 9; i++) hay(k, (i % 3) * 1.13 - 1, Math.floor(i / 3) * .77 - .7, rnd() * .16);
  });
  k.at(-.3, 0, -13.25, -.21, () => {
    for (let i = 0; i < 9; i++) k.part('soft', i % 2 ? 0xebac34 : 0xf8d14c, -3.5 + i * .77, .33, 0, .68, .68, 2.93);
  });
  k.finish(scene);
}

function stalk(k: Kit, x: number, z: number, variant: number) {
  const h = .67 + .09 * Math.cos(variant * 14);
  k.box(0xe5951d, x, h * .47, z, .062, h, .067);
  for (const s of [-1, 1]) {
    k.part('gem', s > 0 ? 0xffc827 : 0xd8b21a, x + s * .09, h * .58, z, .16, .51, .165, 0, .3, -.54 * s);
    k.part('bush', s > 0 ? 0xffcc27 : 0xffdd39, x + s * .049, h + .008, z, .185, .305, .2, 0, 0, -.44 * s);
  }
  k.part('gem', 0xffeb6a, x, h + .175, z, .159, .34, .163);
}

function sprouts(k: Kit, x: number, z: number, y: number, width: number, shade: number) {
  for (let i = 0; i < 4; ++i) {
    const a = i * Math.PI / 2 + .36;
    k.part('bush', i % 2 ? shade : lime, x + Math.cos(a) * width * .27, y, z - Math.sin(a) * width * .27,
      width * .5, width, width * .48, 0, a, -1.04);
  }
}

export function fieldModel(k: Kit, i: number, plant: Plant | null, stage: number) {
  const [x, z] = field(i);
  k.at(x, 0, z, fieldAngle, () => {
    const wet = plant?.watered && stage < 3;
    k.shade(0, 0, 2.93, 2.91);
    k.part('soft', 0x864325, 0, .082, 0, 1.994, .2, 1.994);
    k.part('soft', wet ? 0x7c432a : 0xbd6932, 0, .176, 0, 1.96, .17, 1.96);
    for (let r = -1; r < 2; r++) {
      k.part('soft', wet ? 0x985837 : 0xd68547, r * .573, .26, 0, .424, .126, 1.83);
    }
    if (!plant) return;
    const rnd = dice(i + 101);
    const count = plant.crop === 'wheat' ? 4 : 3;
    for (let a = 0; a < count; a++) for (let b = 0; b < count; b++) {
      const x = (a - (count - 1) / 2) * 1.76 / count + rnd() * .074;
      const z = (b - (count - 1) / 2) * 1.76 / count + rnd() * .046;
      if (stage < 3) {
        sprouts(k, x, z, .32 + stage * .067, .225 + stage * .106, 0x52ad32);
      } else if (plant.crop === 'wheat') {
        stalk(k, x, z, a * b);
      } else if (plant.crop === 'carrot') {
        k.part('trunk', 0xff7d17, x, .41, z, .419, .49, .419, Math.PI);
        k.ball(0xff9031, x, .615, z, .427, .208, .428);
        sprouts(k, x, z, .785, .413, 0x49ab27);
        k.part('bush', 0x76bd1e, x, .82, z, .19, .47, .2);
      } else {
        k.part('bush', 0x288445, x, .443, z, .77, .57, .69);
        sprouts(k, x, z, .66, .396, 0x36a03a);
        for (const s of [-1, 1]) {
          k.ball(s === 1 ? 0xff2947 : 0xec1440, x + .154 * s, .676, z + .167 * s, .32, .342, .319);
          k.ball(0xffac99, x + .154 * s - .04, .811, z + .167 * s + .059, .075);
        }
      }
    }
  });
}

export function locomotive(k: Kit, coach: boolean, fairs: number) {
  const body = [cherry, 0x166eba, 0x963671, 0x0a9076][fairs % 4];
  const iron = 0x303447;
  k.shade(0, 0, 2.67, 1.7, .255);
  k.box(iron, 0, .544, 0, 2.04, .265, .994);
  for (const s of [-1, 1]) for (const x of [-.632, .058, .71]) {
    k.part('drum', iron, x, .44, s * .426, .485, .173, .485, Math.PI / 2);
    k.part('drum', body, x, .44, s * .513, .39, .055, .39, Math.PI / 2);
    k.ball(honey, x, .44, s * .552, .131);
  }
  if (coach) {
    k.box(0xd88432, 0, .88, 0, 1.96, .63, .994);
    for (const x of [-.88, 0, .88]) k.box(honey, x, .94, 0, .096, .72, 1.06);
    for (let i = 0; i < 6; i++) k.ball(i % 3 ? honey : cherry, -.59 + i % 3 * .59, 1.16, i < 3 ? -.24 : .24, .59);
    return;
  }
  k.box(body, 0, .701, 0, 2.21, .138, 1.07);
  k.part('drum', body, .38, 1.052, 0, .8, 1.27, .8, 0, 0, Math.PI / 2);
  for (const x of [.04, .716, 1.01]) k.part('drum', honey, x, 1.053, 0, .838, .071, .838, 0, 0, Math.PI / 2);
  k.part('drum', iron, 1.09, 1.051, 0, .711, .1, .711, 0, 0, Math.PI / 2);
  k.ball(0xffde68, 1.174, 1.112, 0, .22);
  k.box(body, -.581, 1.151, 0, .803, .99, .862);
  k.box(glass, -.581, 1.332, 0, .608, .494, .9);
  k.box(paper, -.581, 1.332, 0, .063, .518, .92);
  k.part('soft', 0x184950, -.591, 1.71, 0, 1.084, .187, 1.152);
  k.part('trunk', iron, .687, 1.638, 0, .391, .533, .391, Math.PI);
  k.part('drum', honey, .687, 1.902, 0, .467, .083, .467);
  k.ball(honey, .107, 1.423, 0, .334);
}
