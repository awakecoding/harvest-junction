import { Group } from 'three';
import type { Building } from './game';
import { barn, coop, depot, fair, lots, mill } from './layout';
import { Kit, bark, cherry, fence, flowers, glass, hay, honey, leaf, paper, tau, teal, tile, trim, wood } from './miniatures';

function pane(k: Kit, x: number, y: number, z: number, size = .52) {
  k.at(x, y, z, 0, () => {
    k.box(trim, 0, 0, .035, 1.16, 1.22, .12);
    k.box(glass, 0, 0, .1, 1, 1, .04);
    k.box(0x71c1ca, -.22, .21, .13, .37, .39, .02);
    k.box(paper, 0, 0, .15, .075, 1, .045);
    k.box(paper, 0, 0, .15, 1, .09, .045);
    k.box(wood, 0, -.62, .16, 1.4, .17, .36);
  }, size);
}

function door(k: Kit, x: number, z: number, w: number, h: number, color: number) {
  k.box(trim, x, h * .51, z, w + .17, h + .14, .1);
  k.box(color, x, h * .5, z + .07, w, h, .08);
  k.box(glass, x, h * .74, z + .13, w * .65, h * .25, .045);
  k.box(paper, x, h * .74, z + .16, .047, h * .25, .035);
  k.ball(honey, x + w * .31, h * .43, z + .16, .105);
  k.box(0xc78c5b, x, .07, z + .26, w + .33, .15, .45);
}

function roof(k: Kit, w: number, d: number, eaves: number, rise: number, color: number, wall: number) {
  k.part('gable', wall, 0, eaves + rise / 2, 0, w, rise, d);
  const angle = Math.atan2(rise, w / 2), length = Math.hypot(w / 2, rise);
  for (const s of [-1, 1]) {
    const x = w * .25 * s, y = eaves + rise / 2;
    k.box(color, x, y, 0, length + .42, .17, d + .41, -angle * s);
    for (let i = 0; i < 5; i++) {
      k.box(color, x, y + .094, (i / 4 - .5) * (d + .19), length + .39, .052, .06, -angle * s);
    }
    for (let i = 1; i < 4; i++) {
      k.box(color, w * s * i / 8, eaves + rise * (1 - i / 4) + .14, 0,
        .047, .08, d + .34, -angle * s);
    }
    k.box(paper, x, y, d * .5 + .215, length + .46, .175, .08, -angle * s);
    k.box(bark, s * (w / 2 + .11), eaves - .16, 0, .11, .12, d + .4);
  }
  k.part('soft', color, 0, eaves + rise + .09, 0, .26, .22, d + .48);
}

function chimney(k: Kit, x: number, y: number, z: number) {
  k.box(0xb75032, x, y, z, .37, 1.27, .4);
  k.box(tile, x, y + .61, z, .51, .19, .52);
  k.box(bark, x, y + .71, z, .32, .03, .34);
}

export function house(k: Kit, walls: number, top: number, shop = false) {
  k.shade(0, .09, 4.3, 3.65);
  k.part('soft', 0xbb8b71, 0, .17, 0, 2.4, .34, 2.12);
  k.box(walls, 0, .95, 0, 2.24, 1.6, 1.98);
  for (const x of [-1.09, 1.09]) {
    k.box(paper, x, .95, .97, .13, 1.57, .14);
    k.at(x, 0, 0, Math.sign(x) * Math.PI / 2, () => pane(k, 0, 1, .051, .65));
  }
  roof(k, 2.24, 1.98, 1.74, .92, top, walls);
  chimney(k, -.77, 2.38, -.4);
  pane(k, 0, 2, 1, .32);
  door(k, -.47, 1, .68, 1.3, shop ? tile : teal);
  pane(k, .51, .96, 1, .62);
  if (shop) {
    awning(k, 1.52, 1.34, 2.2, cherry);
    k.box(wood, .55, .36, 1.39, 1, .59, .47);
    for (let i = 0; i < 3; i++) {
      k.part('ball', 0xf9b443, .24 + .29 * i, .74, 1.4, .24, .24, .56, -.28);
      k.box(paper, .24 + .29 * i, .85, 1.4, .21, .02, .046, .07);
    }
  } else {
    flowers(k, .55, 1.29, 0xff6d9b, 1.42);
    flowers(k, .95, 1.23, trim, 1.02);
  }
}

function awning(k: Kit, height: number, z: number, width: number, color: number) {
  for (let i = -4; i <= 4; i++) {
    const c = i % 2 ? trim : color, x = i * width / 9;
    k.part('box', c, x, height, z, width / 9 + .004, .085, .78, .31);
    k.part('soft', c, x, height - .18, z + .36, width / 9, .21, .078);
  }
}

function redBarn(k: Kit) {
  k.shade(-.45, 0, 5.9, 5.1);
  k.box(tile, 0, 1.1, 0, 3.07, 2.19, 2.88);
  for (let i = -5; i <= 5; i++) {
    k.box(i % 2 ? cherry : 0xe85332, i * .274, 1.1, 1.47, .255, 2.17, .082);
    for (const side of [-1, 1]) k.box(cherry, 1.56 * side, 1.1, i * .255, .075, 2.17, .239);
  }
  for (const s of [-1, 1]) {
    k.box(trim, s * 1.49, 1.14, 1.49, .14, 2.21, .15);
    k.box(paper, s * 1.6, .22, 0, .09, .17, 2.89);
    k.at(s * 1.59, 0, 0, s * Math.PI / 2, () => {
      pane(k, -.67, 1.22, 0, .59);
      pane(k, .67, 1.22, 0, .59);
    });
  }
  k.box(trim, 0, .99, 1.58, 2.06, 1.98, .12);
  k.box(0x972733, 0, .91, 1.67, 1.8, 1.82, .11);
  for (let i = -3; i <= 3; i++) k.box(cherry, .252 * i, .91, 1.735, .226, 1.74, .025);
  for (const s of [-1, 1]) k.beam(trim, [-.87 * s, .08, 1.77], [.87 * s, 1.74, 1.77], .13, .065);
  k.box(trim, 0, 1, 1.8, .075, 1.95, .046);
  k.box(paper, 0, 2.09, 1.6, 3.36, .12, .13);
  roof(k, 3.14, 3.04, 2.2, 1.15, 0x2c5465, cherry);
  pane(k, 0, 2.59, 1.53, .49);
  k.box(paper, 0, 3.46, -.54, .65, .63, .63);
  k.box(glass, 0, 3.54, -.21, .37, .24, .03);
  k.part('cone', cherry, 0, 3.99, -.54, 1.12, .56, 1.12);
  k.part('drum', bark, 0, 4.31, -.54, .048, .58, .048);
  k.box(honey, .22, 4.51, -.54, .44, .24, .053);
  k.at(-2, 0, -.39, 0, () => {
    k.part('drum', 0xffdfaa, 0, 1.65, 0, 1.33, 3.3, 1.33);
    for (const y of [.18, 1.55, 2.91, 3.29]) k.part('drum', paper, 0, y, 0, 1.41, .11, 1.41);
    k.ball(cherry, 0, 3.35, 0, 1.56, 1.36, 1.56);
    k.part('drum', tile, 0, 3.31, 0, 1.63, .15, 1.63);
    k.part('drum', glass, 0, 4, 0, .35, .21, .35);
    for (const x of [-.21, .21]) k.box(wood, x, 1.63, .71, .06, 3.08, .06);
    for (let i = 0; i < 10; i++) k.box(bark, 0, .31 * i + .3, .72, .47, .059, .06);
  });
  hay(k, -1.61, 1.87, -.19);
  hay(k, -1.18, 2.32, .09);
  flowers(k, 1.34, 1.8, honey, 1.4);
}

function windmill(k: Kit) {
  k.shade(0, 0, 3.8, 3.35);
  k.part('trunk', 0xffe6af, 0, 1.67, 0, 2.45, 3.34, 2.45);
  k.part('drum', 0xdba376, 0, .22, 0, 2.51, .44, 2.51);
  k.part('drum', teal, 0, 1.81, 0, 2.22, .15, 2.22);
  k.part('drum', wood, 0, 3.09, 0, 1.99, .24, 1.99);
  k.part('cone', 0x137690, 0, 3.81, 0, 2.4, 1.54, 2.4);
  k.ball(honey, 0, 4.59, 0, .25);
  door(k, 0, 1.12, .57, 1.07, teal);
  for (const angle of [1.45, -1.45]) k.at(0, 0, 0, angle, () => pane(k, 0, 1.09, 1.06, .52));
  flowers(k, -.94, 1.15, 0xff9072, 1.22);
  hay(k, 1.24, .63, -.4);
}

export function sails(parent: Group) {
  const k = new Kit();
  for (let i = 0; i < 4; i++) {
    const s = Math.sin(i * Math.PI / 2), c = Math.cos(i * Math.PI / 2);
    k.beam(bark, [0, 0, 0], [s * 1.96, c * 1.96, 0], .092);
    k.part('box', paper, s * 1.26 + c * .19, c * 1.26 - s * .19, .024,
      .37, 1.27, .066, 0, 0, -i * Math.PI / 2);
    for (let j = 0; j <= 4; j++) {
      const r = .63 + j * .317;
      k.beam(j === 4 ? cherry : wood, [s * r, c * r, .079],
        [s * r + c * .39, c * r - s * .39, .079], j === 4 ? .13 : .042);
    }
  }
  k.ball(wood, 0, 0, .09, .48);
  k.ball(honey, 0, 0, .24, .31);
  const pivot = new Group();
  parent.add(pivot);
  pivot.position.set(mill[0], 0, mill[1]);
  pivot.rotation.y = -.24;
  const blades = k.finish(pivot, false);
  blades.position.set(0, 2.86, 1.22);
  return blades;
}

function station(k: Kit) {
  k.shade(0, 0, 5.1, 4.7);
  k.part('soft', 0xc89469, 0, .13, .14, 3.99, .27, 3.07);
  k.box(0xffc45e, 0, 1.02, 0, 3.07, 1.72, 2);
  k.at(0, 0, 0, Math.PI / 2, () => roof(k, 2.15, 3.2, 1.82, .74, 0xcd5034, paper));
  for (const x of [-1, 1]) pane(k, x, 1, 1, .55);
  door(k, 0, 1, .64, 1.38, teal);
  awning(k, 1.76, 1.32, 3.2, teal);
  for (const x of [-1.47, 1.47]) k.box(bark, x, .91, 1.52, .092, 1.59, .09);
  k.box(paper, 0, 2.38, .53, .99, 1.26, 1.06);
  roof(k, 1.04, 1.02, 2.99, .56, teal, honey);
  k.part('drum', glass, 0, 2.75, 1.12, .81, .12, .81, Math.PI / 2);
  k.part('drum', paper, 0, 2.75, 1.2, .68, .06, .68, Math.PI / 2);
  k.box(bark, 0, 2.85, 1.24, .05, .23, .05);
  k.box(bark, .084, 2.76, 1.24, .22, .048, .045, .16);
  k.box(tile, -1.93, .82, .72, .11, 1.3, .11);
  k.part('soft', cherry, -1.93, 1.2, .72, .56, .45, .55);
  k.box(paper, -1.93, 1.24, 1.01, .37, .073, .04);
}

export function village(k: Kit) {
  k.at(barn[0], 0, barn[1], .5, () => redBarn(k), .91);
  k.at(mill[0], 0, mill[1], -.24, () => windmill(k));
  k.at(depot[0], 0, depot[1], -.29, () => station(k), .91);
  k.at(coop[0], 0, coop[1], .32, () => {
    k.shade(.22, .07, 3, 2.84);
    k.box(0xffc050, 0, .74, 0, 1.58, 1.22, 1.38);
    roof(k, 1.6, 1.42, 1.33, .62, cherry, paper);
    k.box(bark, 0, .59, .73, .53, .85, .15);
    k.part('box', wood, 0, .11, 1, .57, .08, .64, .32);
    pane(k, 0, 1.37, .73, .27);
    fence(k, [-1.32, -1.2], [2.28, -1.2], 4);
    fence(k, [-1.32, -1.2], [-1.32, 1.9], 3);
    fence(k, [-1.32, 1.9], [1.48, 1.9], 3);
    flowers(k, 1.13, -.75, trim, 1.3);
  });
  k.at(-.28, 0, 5.73, -.12, () => {
    fence(k, [-1.53, 0], [.37, 0], 2);
    flowers(k, -.64, .19, 0xff7199, 1.4);
    flowers(k, -1.34, .23, trim, 1.12);
    hay(k, .61, -.01, -.18);
  });
}

function cow(k: Kit) {
  k.shade(0, 0, 1.9, 1.25);
  for (const x of [-.43, .43]) for (const z of [-.19, .19]) {
    k.box(paper, x, .23, z, .14, .45, .15);
    k.box(bark, x, .077, z, .16, .13, .17);
  }
  k.part('soft', trim, 0, .63, 0, 1.19, .67, .63);
  k.part('soft', 0x493333, -.24, .69, .03, .47, .61, .665);
  k.part('soft', trim, .61, .91, .05, .53, .54, .62);
  k.part('soft', 0xff9e8c, .86, .81, .05, .27, .27, .64);
  for (const s of [-1, 1]) {
    k.ball(0x422c2a, .8, 1.01, .05 + s * .28, .115);
    k.ball(bark, .51, 1.12, .05 + s * .33, .17, .13, .24);
    k.part('cone', honey, .54, 1.23, .05 + s * .2, .13, .19, .14);
  }
}

export function chicken(k: Kit, color: number) {
  k.shade(0, 0, .96, .87);
  k.ball(color, 0, .33, 0, .63, .53, .55);
  k.ball(color, .23, .56, 0, .39);
  k.ball(cherry, .22, .76, 0, .18, .19, .15);
  k.part('cone', honey, .47, .53, 0, .17, .22, .17, 0, 0, -Math.PI / 2);
  k.part('bush', color, -.27, .5, 0, .31, .37, .35, 0, 0, .61);
  for (const s of [-1, 1]) {
    k.ball(0x3b262e, .31, .619, .144 * s, .075);
    k.ball(0xffce81, -.04, .36, .236 * s, .33, .27, .11);
  }
}

export function lotModel(k: Kit, i: number, building: Building | null) {
  const [x, z] = lots[i];
  k.at(x, 0, z, [.64, -.46, -.71][i], () => {
    if (building === 'bakery') house(k, 0xffce82, 0xa94635, true);
    else if (building === 'cottage') house(k, 0xffb898, 0x4266a4);
    else if (building === 'dairy') {
      k.at(-.27, 0, -.37, 0, () => house(k, 0xc2e8d7, teal), .83);
      k.at(.36, 0, 1.02, -.63, () => cow(k), .98);
    } else {
      fence(k, [-1.15, -1.04], [1.07, -1.04], 2);
      fence(k, [-1.15, -1.04], [-1.15, -.24], 1);
      flowers(k, -.74, -.65, 0xff718a, 1.47);
      flowers(k, .62, -.38, honey, 1.52);
      flowers(k, -.12, .69, trim, 1.02);
      k.part('bush', leaf, -.75, .25, .38, .78, .63, .77);
      k.box(wood, 0, .48, 0, .12, .92, .12);
      k.part('soft', 0xda8e41, 0, .83, 0, .95, .57, .14);
      k.box(paper, 0, .83, .08, .37, .1, .04);
      k.box(paper, 0, .83, .08, .1, .37, .04);
    }
  }, .93);
}

export function plaza(k: Kit, fairs: number) {
  k.at(fair[0], 0, fair[1], 0, () => {
    k.shade(0, 0, 3.94, 3.69);
    k.part('drum', 0xf7d399, 0, .06, 0, 2.85, .12, 2.85);
    if (fairs) {
      const color = [teal, cherry, 0x824fc0][fairs % 3];
      k.part('drum', color, 0, .26, 0, 2.53, .37, 2.53);
      k.part('cone', color, 0, 2.36, 0, 3.06, 1.62, 3.06);
      k.part('drum', honey, 0, 2.97, 0, .07, 1.26, .07);
      k.box(cherry, .31, 3.43, 0, .64, .38, .05);
      for (let i = 0; i < 12; i++) {
        k.at(0, 0, 0, i * tau / 12, () => {
          k.box(i % 2 ? trim : color, 0, 1.48, 1.34, .75, .26, .12);
          k.ball(honey, 0, 1.41, 1.44, .14);
          if (i % 2) {
            k.box(honey, 0, .95, 1.02, .06, 1.33, .06);
            k.ball(paper, 0, .94, 1.02, .62, .35, .32);
            k.ball(trim, .23, 1.16, 1.02, .27);
          } else k.beam(paper, [0, 3.16, .01], [0, 1.57, 1.46], .059);
        });
      }
    } else {
      k.part('drum', 0xdca66e, 0, .28, 0, 1.8, .43, 1.8);
      k.part('drum', paper, 0, .51, 0, 1.94, .12, 1.94);
      k.part('drum', 0x4bc8df, 0, .58, 0, 1.71, .065, 1.71);
      k.part('trunk', paper, 0, .82, 0, .53, .66, .53);
      k.ball(paper, 0, 1.11, 0, 1.01, .27, 1.01);
      k.ball(0x71e3f1, 0, 1.34, 0, .23, .51, .23);
    }
    for (const s of [-1, 1]) flowers(k, s * 1.12, .9, 0xff5f65, 1.14);
  });
}
