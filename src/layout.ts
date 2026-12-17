import { CatmullRomCurve3, Vector3 } from 'three';
import type { Site } from './miniatures';

export const fieldAngle = -.44;
export const step = 2.05;
export const farm: Site = [-.45, .72];
export const barn: Site = [-5.55, -2.25];
export const mill: Site = [1.5, -4.75];
export const coop: Site = [-6.25, 3.8];
export const depot: Site = [6.3, 4.5];
export const fair: Site = [-1.65, -5.24];
export const works: Record<number, Site> = {
  4: [3.53, -2.77], 8: [3.71, 6.29], 10: [1.57, 10.89], 15: [-.9, -11.45],
  20: [-7.22, -5.79], 30: [-4.45, -6.19], 40: [5.9, -11.58], 50: depot
};
export const lots: Site[] = [[-7.52, 1.12], [5.66, -4.98], [7.28, -.5]];
export const lotsNames = ['Apple lane', 'North hill', 'River walk'];

export function field(i: number): Site {
  const x = (Math.floor(i / 3) - 1) * step, z = ((i % 3) - 1) * step;
  return [farm[0] + Math.cos(fieldAngle) * x + Math.sin(fieldAngle) * z,
          farm[1] - Math.sin(fieldAngle) * x + Math.cos(fieldAngle) * z];
}

const rails = [[0, 7.75], [-5.2, 7.65], [-9.1, 5.1], [-10.15, .05], [-9.3, -5.4],
  [-5.3, -8.2], [0, -8.6], [5.35, -8.28], [9.9, -6], [10.84, -.48], [9.65, 4.9], [5.6, 7.38]];
export const track = new CatmullRomCurve3(rails.map(([x, z]) => new Vector3(x, 0, z)), true);
export const trainPoint = (fraction: number) => track.getPointAt((fraction % 1 + 1) % 1);

export const river: Site[] = [
  [-39, 14], [-25, 15], [-19, 12.5], [-13, 14], [-9.4, 11.28], [-5, 10.77],
  [.1, 11.18], [4.38, 10.16], [8.7, 6.22], [9.15, 2.6], [9.6, -.9],
  [8.27, -5.9], [9.45, -9.1], [14, -12], [14, -15], [12, -20], [16, -37]
];
export const brook = new CatmullRomCurve3(river.map(([x, z]) => new Vector3(x, 0, z)));
