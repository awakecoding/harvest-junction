import init, { almanac, Game } from './pkg/village';

export const gameName = 'Harvest Junction';

export type Crop = 'wheat' | 'carrot' | 'berry';
export type Import = 'furniture' | 'fish' | 'iron' | 'syrup' | 'cloth';
export type Good = Crop | 'egg' | 'flour' | 'milk' | 'bread' | 'cake' | Import | 'chowder' | 'tools' | 'waffles' | 'lantern';
export type Station = 'coop' | 'mill' | 'dairy' | 'bakery' | 'kitchen' | 'forge';
export type Building = 'cottage' | 'dairy' | 'bakery';
export type Project = Building | 'fields' | 'fair';
export type Bundle = [Good, number][];
export interface Plant { crop: Crop; planted: number; ready: number; watered: boolean }
export interface Batch { item: Good; ready: number }
export interface Cost { coins: number; wood: number; needs: Bundle }
export interface Order extends Cost { name: string; tickets: number }
export interface Plan extends Cost { project: Project; owned: boolean }
export interface Recipe { station: Station; item: Good; amount: number; seconds: number; needs: Bundle }
export interface Stop { name: string; coins: number; wood: number; goods: Bundle; instant: boolean }
export interface Rail {
  position: number; laps: number; rolls: [number, number] | null; stamps: number; trips: number;
}
export interface Crew { rank: number; since: number }
export type Steward = 'pip' | 'bea' | 'otto';
export interface Journey {
  level: number; progress: number; stars: number; trades: number; crews: (Crew | null)[];
  council: Record<Steward, number>;
}
export type Goal = Cost & {
  number: number; title: string; story: string; target: number; stars: number; payout: number;
} & (
  | { kind: 'harvest'; crop: Crop | null }
  | { kind: 'orders' | 'ride' | 'cargo' | 'restore' }
  | { kind: 'craft'; item: Good }
  | { kind: 'trade'; town: number }
);
export interface Offer extends Cost { amount: number }
export interface Partner {
  name: string; trade: Import; business: string; milestone: number; open: boolean; offers: Offer[];
}
export interface Atlas { index: number; name: string; towns: Partner[] }
export interface Chapter { index: number; county: string; goal: Goal; road: Goal[]; seats: number }
export interface Town {
  coins: number; wood: number; tickets: number;
  stock: Record<Good, number>;
  plots: (Plant | null)[];
  batches: Partial<Record<Station, Batch>>;
  lots: (Building | null)[];
  fairs: number; harvests: number; deliveries: number;
  rail: Rail; muted: boolean; reduced: boolean;
  journey: Journey;
}
export interface View {
  town: Town; orders: Order[]; plans: Plan[]; chapter: Chapter; harvest: number; available: Good[];
}
export interface Catalog {
  prices: Bundle; crops: [Crop, number][]; recipes: Recipe[]; stops: Stop[];
  harvest: number; cottage_bonus: number; lap_coins: number; lap_wood: number; album_coins: number;
  county_size: number; exports: Import[]; crew_costs: number[]; crew_unlock: number;
  freight_seconds: number; freight_cap: number; freight_coins: number;
  parcel_bonus: number;
}
export type Command =
  | { type: 'tend'; plot: number; seed: Crop }
  | { type: 'sow'; seed: Crop }
  | { type: 'make'; item: Good }
  | { type: 'collect'; station: Station }
  | { type: 'sell'; item: Good; count: number }
  | { type: 'deliver'; lane: number }
  | { type: 'ride'; choice: number }
  | { type: 'build'; project: Project; lot?: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'complete'; level: number }
  | { type: 'trade'; region: number; town: number; offer: number }
  | { type: 'hire'; town: number }
  | { type: 'appoint'; steward: Steward }
  | { type: 'harvest' | 'roll' | 'sound' | 'motion' | 'unload' | 'rush' };

export const goods: Record<Good, string> = {
  wheat: 'Wheat', carrot: 'Carrots', berry: 'Berries', egg: 'Eggs',
  flour: 'Flour', milk: 'Milk', bread: 'Bread', cake: 'Shortcake',
  furniture: 'Furniture', fish: 'Fish', iron: 'Iron', syrup: 'Syrup', cloth: 'Cloth',
  chowder: 'Chowder', tools: 'Tools', waffles: 'Waffles', lantern: 'Lanterns'
};
export const places: Record<Project | Station, string> = {
  coop: 'Henhouse', mill: 'Windmill', cottage: 'Rose Cottage', dairy: 'Dairy',
  bakery: 'Bakery', fields: 'East field', fair: 'Clover Fair', kitchen: 'Kitchen', forge: 'Forge'
};
export const now = () => Math.floor(Date.now() / 1000);
export const enough = (town: Town, needs: Bundle) => needs.every(([g, n]) => town.stock[g] >= n);
export const ready = (town: Town, time: number) => town.plots.filter(p => p && p.ready <= time).length;
export const stamps = (rail: Rail) => rail.stamps.toString(2).replaceAll('0', '').length;
export const waiting = (crew: Crew | null, c: Catalog, time: number) => !crew ? 0 :
  Math.min(c.freight_cap, Math.max(0, Math.floor((time - crew.since) / c.freight_seconds))) * crew.rank;
export const freight = (j: Journey, c: Catalog, time: number) =>
  j.crews.reduce((total, crew) => total + waiting(crew, c, time), 0);
export const affordable = (view: View, plan: Plan) =>
  !plan.owned && view.town.coins >= plan.coins && view.town.wood >= plan.wood &&
  enough(view.town, plan.needs) && (plan.project !== 'fair' ||
    (view.town.rail.laps > 0 && view.plans.every(p => p.owned || p.project === 'fair')));

export function destination(rail: Rail, choice: number, count: number) {
  if (!rail.rolls) throw new Error('Choose a ticket before travelling.');
  const target = rail.position + rail.rolls[choice];
  return { index: target % count, lap: target >= count };
}

export function createGame(bytes: Uint8Array) {
  return new Game(bytes, now(), crypto.getRandomValues(new Uint32Array(1))[0],
    matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export async function loadEngine(): Promise<Catalog> {
  await init();
  return JSON.parse(almanac());
}
