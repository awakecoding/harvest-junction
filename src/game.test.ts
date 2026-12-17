import { readFileSync } from 'node:fs';
import { beforeAll, expect, test } from 'vitest';
import { Game, almanac, initSync } from './pkg/village';
import { affordable, destination, enough, ready, type Catalog, type Command, type View } from './game';

beforeAll(() => {
  initSync({ module: readFileSync('src/pkg/village_bg.wasm') });
});

test('a saved train ticket reopens at the same two destinations', () => {
  const game = new Game([], 1000, 42, false);
  game.play('{"type":"harvest"}', 1000);
  game.play('{"type":"deliver","lane":0}', 1001);
  game.play('{"type":"roll"}', 1001);
  const pending: View = JSON.parse(game.view());
  const file = game.checkpoint();
  game.free();
  expect(new TextDecoder().decode(file.slice(0, 16))).toBe('SQLite format 3\0');
  const reopened = new Game(file, 2000, 13, true);
  const view: View = JSON.parse(reopened.view());
  expect(view.town.rail.rolls).toEqual(pending.town.rail.rolls);
  expect(view.town.tickets).toBe(0);
  expect(affordable(view, view.plans.find(p => p.project === 'cottage')!)).toBe(true);
  const catalog: Catalog = JSON.parse(almanac());
  const route = destination(view.town.rail, 1, catalog.stops.length);
  reopened.play('{"type":"ride","choice":1}', 2001);
  expect(JSON.parse(reopened.view()).town.rail.position).toBe(route.index);
  expect(() => reopened.play('{"type":"ride","choice":1}', 2001)).toThrow(/choose/i);
  reopened.free();
});

test('farm controls agree with harvest and order boundaries in WebAssembly', () => {
  const game = new Game([], 100, 8, false);
  const view = (): View => JSON.parse(game.view());
  expect(enough(view().town, view().orders[0].needs)).toBe(false);
  game.play('{"type":"harvest"}', 100);
  expect(enough(view().town, view().orders[0].needs)).toBe(true);
  game.play('{"type":"sow","seed":"wheat"}', 120);
  expect(ready(view().town, 126)).toBe(0);
  expect(ready(view().town, 127)).toBe(9);
  expect(() => game.play('{"type":"harvest"}', 126)).toThrow(/ripe/);
  game.play('{"type":"harvest"}', 127);
  expect(view().town.stock.wheat).toBe(24);
  game.free();
});

test.each(['pip', 'bea', 'otto'] as const)('the %s appointment changes the payout and cannot reuse a seat', steward => {
  const game = new Game([], 0, 955, true);
  const play = (action: Command) => game.play(JSON.stringify(action), 100);
  expect(() => play({ type: 'appoint', steward })).toThrow(/county/);
  play({ type: 'harvest' });
  play({ type: 'deliver', lane: 0 });
  play({ type: 'roll' });
  play({ type: 'ride', choice: 0 });
  play({ type: 'complete', level: 4 });
  play({ type: 'appoint', steward });
  expect(() => play({ type: 'appoint', steward: 'bea' })).toThrow(/county/);
  const saved = game.checkpoint();
  game.free();

  const restored = new Game(saved, 100, 42, false);
  const view = (): View => JSON.parse(restored.view());
  expect(view().chapter.seats).toBe(0);
  const before = view().town;
  restored.play('{"type":"deliver","lane":0}', 100);
  expect(view().town.coins - before.coins).toBe(steward === 'pip' ? 38 : 30);
  restored.play('{"type":"make","item":"flour"}', 100);
  restored.play('{"type":"collect","station":"mill"}', 110);
  expect(view().town.stock.flour).toBe(steward === 'otto' ? 3 : 2);
  restored.play('{"type":"sow","seed":"wheat"}', 110);
  restored.play('{"type":"harvest"}', 117);
  expect(view().town.stock.wheat).toBe(steward === 'bea' ? 27 : 18);
  restored.free();
});
