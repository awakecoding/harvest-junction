import { house } from './houses';
import { works } from './layout';
import { Kit, bark, cherry, flowers, glass, honey, paper, teal, tile, trim, wood } from './miniatures';

export const phaseOf = (level: number) =>
  `${Object.keys(works).filter(n => level > Number(n)).length}:${Math.floor((level - 1) / 50)}`;

function stall(k: Kit, open: boolean) {
  k.shade(0, 0, 2.9, 2.35);
  k.box(wood, 0, .36, 0, 2.05, .69, 1.21);
  for (const s of [-1, 1]) {
    k.box(bark, s * .94, 1.16, -.35, .11, 1.75, .12);
    k.box(0xe59a49, 0, .32 + s * .23, .63, 2.14, .12, .084);
  }
  if (!open) {
    for (let i = 0; i < 6; ++i) k.box(i % 2 ? 0x9b8356 : 0x907151, (i - 2.5) * .32, 1.04, -.17, .293, 1.31, .14, .01);
    k.box(0xcfa161, 0, 1.25, -.05, 2.3, .16, .08, -.26);
    k.box(0xb59661, -.3, 1.71, 0, 1.7, .14, .92, .11);
    flowers(k, -.93, .68, trim);
    return;
  }
  for (let i = -4; i <= 4; ++i) {
    const c = i % 2 ? paper : cherry;
    k.part('box', c, i * .275, 1.97, .08, .28, .14, 1.71, .26);
    k.part('soft', c, i * .275, 1.66, .883, .29, .31, .09);
  }
  for (let n = 0; n < 3; n++) {
    k.box(paper, (n - 1) * .67, .73, .17, .61, .17, .74);
    for (let i = 0; i < 4; ++i) k.ball([0x8ecb27, honey, 0xff4032][n], (n - 1) * .67 + i % 2 * .26 - .13,
      .86, .01 + Math.floor(i / 2) * .3, .3);
  }
  k.part('drum', wood, -1.22, .44, .14, .54, .89, .54);
  k.part('drum', glass, -1.22, .67, .14, .558, .082, .558);
}

function freightShed(k: Kit) {
  k.shade(0, 0, 2.61, 1.68);
  k.box(0xbd885d, 0, .155, 0, 2.28, .31, 1.27);
  for (const side of [-1, 1]) k.box(bark, side * .99, .82, -.05, .093, 1.25, .106);
  k.part('soft', teal, 0, 1.42, -.18, 2.32, .18, 1.03, .12);
  k.box(honey, 0, 1.32, .36, 2.26, .13, .068);
  for (let i = 0; i < 3; i++) {
    k.box(i === 1 ? 0xe29551 : 0xb06036, (i - 1) * .58, .59, .24, .52, .55, .56);
    k.box(paper, (i - 1) * .58, .59, .24, .089, .57, .57);
  }
}

function bridgeLights(k: Kit) {
  for (const x of [-.78, .78]) {
    for (let i = -3; i <= 3; ++i) k.box(0xce5639, x, .51 - .01 * i * i, i * .45, .14, .76, .41);
    k.box(paper, x, .92, 0, .24, .13, 3.39);
    for (const z of [-1.45, 1.45]) {
      k.box(teal, x, .99, z, .14, 1.44, .14);
      k.ball(honey, x, 1.78, z, .39, .55, .39);
      k.part('cone', teal, x, 2.11, z, .53, .36, .53);
    }
  }
  k.at(-3.71, 0, .23, 1.51, () => {
    k.shade(0, 0, 1.72, 3.04);
    k.part('soft', tile, 0, .21, 0, 1.11, .43, 2.34);
    k.part('soft', paper, 0, .45, 0, 1.22, .16, 2.39);
    k.box(trim, 0, .76, -.18, 1, .5, 1.46);
    k.box(glass, 0, .81, -.18, 1.04, .27, 1.49);
    k.box(teal, 0, 1.06, -.18, 1.13, .13, 1.59);
    k.part('drum', cherry, 0, 1.3, -.41, .31, .49, .31);
    k.part('drum', bark, 0, 1.55, -.41, .37, .12, .37);
  });
}

function glasshouse(k: Kit) {
  k.shade(0, 0, 4.92, 3.49);
  k.box(0xc7895a, 0, .27, 0, 3.24, .54, 2.1);
  k.box(0x6dc9bc, 0, .94, 0, 3.2, 1.12, 2.01);
  for (const s of [-1, 1]) {
    k.part('box', 0x9fe8d1, 0, 1.79, .54 * s, 3.38, .12, 1.3, s * .52);
    for (let i = -2; i <= 2; i++) {
      k.part('box', trim, i * .79, 1.79, .54 * s, .08, .16, 1.32, s * .52);
      k.box(paper, i * .79, .94, s * 1.03, .08, 1.21, .13);
    }
  }
  k.box(teal, 0, 2.14, 0, 3.45, .15, .27);
  k.box(teal, 0, .78, 1.13, .7, 1.36, .11);
  for (const x of [-1.15, -.69, .68, 1.17]) flowers(k, x, 1.37, 0xf45571, 1.46);
}

function tower(k: Kit, completed: number) {
  k.box(0xffbe59, .09, 3.56, -.27, 1.09, 2.12, 1.14);
  k.box(paper, .09, 4.53, -.27, 1.31, .22, 1.32);
  k.part('cone', teal, .09, 5.25, -.27, 1.79, 1.49, 1.78);
  k.ball(honey, .09, 6.05, -.27, .31);
  k.box(bark, .09, 6.38, -.27, .07, .72, .07);
  k.box([teal, cherry, 0xa451ad, 0x2c86ae][completed % 4], .57, 6.58, -.27, .92, .45, .079);
  for (const s of [-1, 1]) k.box(glass, s * .185 + .09, 4, .315, .21, .7, .08);
}

export function restoredTown(k: Kit, level: number) {
  function at(number: number, angle: number, draw: () => void, scale = 1) {
    const [x, z] = works[number];
    k.at(x, 0, z, angle, draw, scale);
  }
  at(4, -.47, () => stall(k, level > 4), .72);
  if (level > 8) at(8, -.17, () => freightShed(k), .76);
  if (level > 10) at(10, 0, () => bridgeLights(k));
  at(15, -.14, () => level > 15 ? glasshouse(k) : house(k, paper, teal), .9);
  at(20, .57, () => {
    house(k, level > 20 ? 0xbf6142 : 0xf5b467, level > 20 ? glass : teal);
    if (level > 20) for (const [x, h] of [[.38, 3.4], [1, 4.31]]) {
      k.part('trunk', 0xc36231, x, h / 2, -.71, .56, h, .56);
      k.part('drum', glass, x, h, -.71, .55, .16, .55);
      k.part('drum', honey, x, h + .085, -.71, .38, .035, .38);
    }
  }, .8);
  at(30, -.21, () => house(k, level > 30 ? 0xfcaa3d : 0xffdeb8, cherry, level > 30), .77);
  at(40, -.52, () => {
    house(k, paper, level > 40 ? 0x7346ac : 0xef9132, level > 40);
    if (level > 40) for (const x of [-1.4, 1.4]) {
      k.box(0xf5be74, x, 1.21, 0, .69, 2.42, .69);
      k.part('cone', 0x7346ac, x, 2.9, 0, 1.21, 1.28, 1.21);
      k.ball(honey, x, 3.58, 0, .24);
    }
  }, .89);
  if (level > 50) at(50, -.29, () => tower(k, Math.floor((level - 1) / 50)), .91);
  const flags = Math.min(14, Math.floor((level - 1) / 50));
  if (flags > 0) {
    for (const s of [-1, 1]) k.box(bark, 2.45 * s, 1.03, 6.51, .084, 2, .084);
    k.box(paper, 0, 1.97, 6.51, 4.92, .05, .05);
    for (let i = 0; i < flags; ++i) k.part('cone', [cherry, honey, teal][i % 3],
      i * .34 - 2.22, 1.76, 6.51, .32, .43, .18, Math.PI);
  }
}
