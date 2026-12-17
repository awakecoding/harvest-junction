import '@fontsource/lilita-one/latin-400.css';
import './style.css';
import './journey.css';
import { icon, sprites, type Icon } from './art';
import { councilBook, journeyBook, tradeMap } from './atlas';
import { button, guide, page, placeTools, prize, railHeader, railTools, tools, topBar, type Placement, type Sheet } from './book';
import { createGame, freight, gameName, goods, loadEngine, now, places, ready, stamps, type Atlas, type Building, type Catalog,
  type Command, type Crop, type Good, type Station, type View } from './game';
import { controls } from './gestures';
import { field } from './layout';
import { Pins } from './pins';
import type { Game } from './pkg/village';
import { sound } from './sound';
import { Saves } from './storage';
import { World, type Mode } from './world';

const el = (id: string) => document.getElementById(id)!;
const root = el('game'), sheet = el('sheet'), notice = el('notice');
const message = (e: unknown) => e instanceof Error ? e.message : String(e);
const cache = new WeakMap<HTMLElement, string>();
type Panel = Sheet | 'journey' | 'map' | 'council';

function paint(container: HTMLElement, html: string) {
  const stable = html.replace(/data-until="(\d+)">\d+s/g, 'data-until="$1">');
  if (cache.get(container) === stable) return;
  cache.set(container, stable);
  const old = container.querySelector('.pages')?.scrollTop ?? 0;
  const focus = container.contains(document.activeElement) ? document.activeElement?.getAttribute('data-act') : null;
  container.innerHTML = html;
  const pages = container.querySelector('.pages');
  if (pages) pages.scrollTop = old;
  if (focus) container.querySelector<HTMLElement>(`[data-act="${focus}"]`)?.focus({ preventScroll: true });
}

let toastTimer = 0;
function toast(text: string, duration = 2400) {
  clearTimeout(toastTimer);
  notice.textContent = text;
  notice.classList.toggle('show', !!text);
  toastTimer = window.setTimeout(() => notice.classList.remove('show'), duration);
}

function burst(x: number, y: number, item: Icon, text: string) {
  const reward = document.createElement('span');
  reward.className = 'reward';
  reward.innerHTML = `${icon(item)}${text}`;
  reward.style.left = `${x}px`;
  reward.style.top = `${y}px`;
  el('effects').append(reward);
  setTimeout(() => reward.remove(), 1080);
}

function celebrate() {
  if (root.classList.contains('still')) return;
  for (let i = 0; i < 44; ++i) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = ['#ff5c43', '#ffe34a', '#75eecc', '#ff9dec'][i % 4];
    piece.style.animationDelay = `${Math.random() * .81}s`;
    el('effects').append(piece);
    setTimeout(() => piece.remove(), 3400);
  }
}

function play(game: Game, saves: Saves | null, c: Catalog, initialWarning: string, recovered: boolean) {
  root.hidden = false;
  const world = new World(el('world') as HTMLCanvasElement, el('frame'));
  const pins = new Pins(el('pins'), world);
  let view: View = JSON.parse(game.view());
  let seed: Crop = 'wheat', active: Panel | null = null, placement: Placement | null = null;
  let county = view.chapter.index, destination = 0;
  let promotionTimer = 0;
  const atlas = (id: number): Atlas => JSON.parse(game.atlas(id));
  let candidate: Game | undefined;
  const wide = matchMedia('(min-width: 900px) and (min-height: 650px)');
  const docked = () => wide.matches && !!active && ['orders', 'make', 'barn', 'build', 'journey'].includes(active);
  let riding = false, onTrain = false, arrival = '', saveError = initialWarning;
  let restoreFocus = '';
  const mode = (): Mode => placement ? 'place' : onTrain ? 'rail' : 'farm';
  const phase = (i: number) => {
    const p = view.town.plots[i];
    return !p ? 'sow' : p.ready <= now() ? 'pick' : p.watered ? 'wait' : 'water';
  };
  const camera = [['out', 'Zoom out', 'minus'], ['home', 'Center farm', 'home'], ['in', 'Zoom in', 'plus']] as const;
  el('camera').innerHTML = camera.map(([a, name, art]) => button(a, name, icon(art), 'camera-btn')).join('');

  function render(time = now()) {
    const t = view.town, screen = mode();
    root.dataset.mode = screen;
    root.classList.toggle('still', t.reduced);
    root.classList.toggle('shopping', !!active);
    root.classList.toggle('atlas-open', active === 'map');
    root.classList.toggle('docked', docked());
    root.classList.toggle('riding', riding);
    const modal = !!active && !docked();
    for (const id of ['stage', 'lower', 'guide', 'top', 'camera']) el(id).inert = modal;
    sheet.setAttribute('role', modal ? 'dialog' : 'complementary');
    if (modal) sheet.setAttribute('aria-modal', 'true');
    else sheet.removeAttribute('aria-modal');
    paint(el('top'), topBar(t));
    paint(el('guide'), onTrain ? railHeader(t, c, riding) : placement ? '' : guide(view));
    paint(el('lower'), placement ? placeTools(t, placement) : onTrain ? railTools(t, c, riding, arrival) :
      tools(view, c, seed, time));
    sheet.hidden = !active;
    if (active) {
      if (active === 'journey') paint(sheet, journeyBook(view, c, time));
      else if (active === 'council') paint(sheet, councilBook(view, c));
      else if (active === 'map') paint(sheet, tradeMap(view, atlas(county), c, destination, time));
      else paint(sheet, page(active, view, c, time, !!saves));
      if (saveError && active === 'settings') el('save-state').textContent = `Not saving: ${saveError}`;
      if (active === 'restore' && candidate) {
        const { town }: View = JSON.parse(candidate.view());
        el('file-summary').textContent = `Level ${town.journey.level} · ${town.harvests} harvests, ${town.deliveries} orders and ${town.fairs} fairs.`;
      }
    }
    el('warning').hidden = !!saves;
    world.sync(t, time, c.stops.length);
    world.setMode(screen, active === 'settings' || active === 'restart' || active === 'map');
    pins.draw(view, c, time, screen, placement, riding);
  }

  function open(which: Panel | null, target = '') {
    const previouslyOpen = active;
    if (active === 'restore' && which !== 'restore') {
      candidate?.free();
      candidate = undefined;
    }
    if (!active && which) restoreFocus = document.activeElement?.getAttribute('data-act') ?? '';
    active = which;
    if (which && which !== 'album') { placement = null; onTrain = false; }
    render();
    if (which) {
      const pages = sheet.querySelector<HTMLElement>('.pages')!;
      if (which !== previouslyOpen || which === 'map') pages.scrollTop = 0;
      const row = target && pages.querySelector<HTMLElement>(`[data-item="${target}"]`);
      if (row) pages.scrollTop = row.offsetTop - pages.offsetTop - 6;
      el('sheet-title').focus({ preventScroll: true });
    } else if (previouslyOpen && restoreFocus) {
      root.querySelector<HTMLElement>(`#top [data-act="${restoreFocus}"], #lower [data-act="${restoreFocus}"]`)?.focus({ preventScroll: true });
    }
  }

  function showMap(town?: number, index = view.chapter.index) {
    const goal = view.chapter.goal;
    county = index;
    destination = town ?? (goal.kind === 'trade' ? goal.town : 0);
    open('map');
  }

  function promote(previous: View) {
    const j = view.town.journey, goal = previous.chapter.goal;
    const banner = el('promotion');
    const announcement = previous.chapter.index !== view.chapter.index ? `${view.chapter.county} discovered` :
      goal.kind === 'restore' ? `${goal.title} restored` : 'Level complete';
    banner.innerHTML = `${icon('star')}<span>${announcement}<strong>Level ${j.level.toLocaleString('en')} · +${goal.stars} ${goal.stars > 1 ? 'stars' : 'star'}</strong></span>`;
    banner.classList.add('show');
    clearTimeout(promotionTimer);
    promotionTimer = window.setTimeout(() => banner.classList.remove('show'), 2600);
    if (goal.kind === 'restore') celebrate();
  }

  function back() {
    onTrain = false;
    placement = null;
    open(null);
  }

  function failedSave(error: unknown) {
    if (!saves) return;
    saves = null;
    saveError = message(error);
    console.error('Town save paused', error);
    render();
    toast(`Save paused. ${saveError}`, 5200);
  }

  async function act(command: Command, tone: Parameters<typeof sound>[0]) {
    const previous = view;
    const encoded = JSON.stringify(command), time = now();
    try {
      game.play(encoded, time);
    } catch (error) {
      toast(message(error));
      return false;
    }
    const updated: View = JSON.parse(game.view());
    sound(tone, updated.town.muted);
    if (saves) {
      try {
        // A reload may cancel an open WebKit transaction. Never show the new
        // level (or a partial objective) before its database image commits.
        await saves.commit(game, encoded, time);
      } catch (error) { failedSave(error); }
    }
    view = updated;
    if (previous.town.journey.level !== view.town.journey.level) promote(previous);
    return true;
  }

  function select(crop: Crop) {
    seed = crop;
    const seconds = c.crops.find(([g]) => g === seed)![1];
    sound('tap', view.town.muted);
    toast(`${goods[seed]} · ${seconds}s · Tap bare soil to plant`);
  }

  function chooseTown() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.db,application/octet-stream,application/vnd.sqlite3';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        if (file.size === 0 || file.size > 512 * 1024) throw new Error('Invalid database size');
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (active !== 'settings') return;
        candidate = createGame(bytes);
        open('restore');
      } catch (error) {
        console.warn('Cannot import town', error);
        toast(`This is not a readable ${gameName} file. Your town is unchanged.`, 4100);
      }
    };
    input.click();
  }

  function finishRide(old: View, pick: number) {
    const rail = view.town.rail, stop = c.stops[rail.position], distance = old.town.rail.rolls![pick];
    riding = true;
    arrival = '';
    world.ride(old.town.rail.position, distance, c.stops.length, () => {
      riding = false;
      const lap = rail.laps > old.town.rail.laps;
      const album = stamps(rail) === c.stops.length && stamps(old.town.rail) < c.stops.length;
      if (lap || album) celebrate();
      arrival = `<strong>${stop.name}</strong> ${prize(stop)}${lap ? ` + lap: ${c.lap_coins} coins, ${c.lap_wood} timber` : ''}`;
      if (album) toast(`Stamp book complete! +${c.album_coins} coins`, 4800);
      sound('trade', view.town.muted);
      render();
    });
  }

  // Preserve the order of taps in a sweep while the previous turn is saving.
  let turns = Promise.resolve();
  function invoke(raw: string) {
    turns = turns.then(() => perform(raw)).catch(error => {
      console.error('Could not apply game action', raw, error);
      toast(`Action interrupted: ${message(error)}`, 4200);
    });
  }

  async function perform(raw: string) {
    if (riding) return;
    const [name, arg] = raw.split(':'), index = Number(arg);
    const t = view.town, prev = view;
    switch (name) {
      case 'settings': case 'orders': case 'barn': case 'make': case 'help': case 'restart': case 'journey': case 'council':
        open(name); return;
      case 'appoint':
        if (arg !== 'bea' && arg !== 'pip' && arg !== 'otto') return;
        if (!await act({ type: 'appoint', steward: arg }, 'build')) return;
        toast(`${arg[0].toUpperCase() + arg.slice(1)} joined the council!`);
        celebrate();
        break;
      case 'map': showMap(arg ? index : undefined); return;
      case 'visit': showMap(index, county); sound('tap', t.muted); return;
      case 'latest': showMap(); return;
      case 'county':
        if (county + index >= 0 && county + index <= view.chapter.index) showMap(destination, county + index);
        return;
      case 'complete': {
        if (!await act({ type: 'complete', level: index }, 'build')) return;
        if (prev.chapter.goal.kind === 'restore') {
          back();
          world.visit(index);
        } else open('journey');
        return;
      }
      case 'exchange': {
        const partner = atlas(county).towns[destination];
        if (!await act({ type: 'trade', region: county, town: destination, offer: index }, 'trade')) return;
        toast(`${partner.name} sent ${partner.offers[index].amount} ${goods[partner.trade].toLowerCase()} · +${view.town.coins - t.coins} coins`);
        break;
      }
      case 'hire': {
        if (!await act({ type: 'hire', town: destination }, 'build')) return;
        toast(`${goods[c.exports[destination]]} crew · Rank ${view.town.journey.crews[destination]!.rank}`);
        break;
      }
      case 'unload': {
        const total = freight(t.journey, c, now());
        if (!await act({ type: 'unload' }, 'trade')) return;
        toast(`Unloaded ${total} goods · +${view.town.coins - t.coins} coins`);
        break;
      }
      case 'rush':
        if (!await act({ type: 'rush' }, 'pick')) return;
        toast('Crops and batches ready to collect');
        break;
      case 'close': open(active === 'restart' || active === 'restore' ? 'settings' : null); return;
      case 'cancel': open('build'); return;
      case 'back': back(); return;
      case 'seed': select(arg as Crop); break;
      case 'in': world.zoom(1.2); return;
      case 'out': world.zoom(1 / 1.2); return;
      case 'home': world.home(); return;
      case 'point':
        back(); world.home();
        toast(t.harvests ? 'Tap a plot or pick a seed below.' : 'Tap the golden wheat or use Pick all.');
        return;
      case 'plot': {
        const p = t.plots[index], intent = phase(index);
        if (intent === 'wait') { toast(`Ready in ${p!.ready - now()}s`); return; }
        if (!await act({ type: 'tend', plot: index, seed }, intent)) return;
        const at = world.project(...field(index), .87);
        burst(at.x, at.y, intent === 'water' ? 'water' : p?.crop ?? seed,
          intent === 'water' ? 'Watered' : p ? `+${prev.harvest}` : 'Planted');
        break;
      }
      case 'harvest': {
        const number = ready(t, now());
        if (!await act({ type: 'harvest' }, 'pick')) return;
        t.plots.forEach((p, i) => {
          if (!p || view.town.plots[i]) return;
          const at = world.project(...field(i), .75);
          burst(at.x, at.y, p.crop, `+${prev.harvest}`);
        });
        if (number && !t.deliveries) toast('Orders are ready. Send one at the station!');
        break;
      }
      case 'sow':
        if (!await act({ type: 'sow', seed }, 'sow')) return;
        toast('Tap a growing plot to water it and cut the wait in half.');
        break;
      case 'need': {
        const crop = c.crops.find(([g]) => g === arg)?.[0];
        if (crop) {
          if (!docked()) back();
          world.home(); select(crop);
          if (t.plots.every(Boolean)) toast('Pick ripe crops to make room, then plant your seeds.');
        } else {
          const dest = c.exports.findIndex(item => item === arg);
          if (dest >= 0) {
            const current = view.chapter.index;
            showMap(dest, current && !atlas(current).towns[dest].open ? current - 1 : current);
          } else {
            const station = c.recipes.find(r => r.item === arg)?.station;
            open('make', (station && t.batches[station]?.item) ?? arg);
          }
        }
        break;
      }
      case 'work': open('make', t.batches[arg as Station]?.item ?? c.recipes.find(r => r.station === arg)?.item); return;
      case 'collect': {
        const station = arg as Station, batch = t.batches[station];
        if (!batch || !await act({ type: 'collect', station }, 'pick')) return;
        toast(`${goods[batch.item]} added to the barn`);
        break;
      }
      case 'produce':
        if (!await act({ type: 'make', item: arg as Good }, 'sow')) return;
        break;
      case 'sell':
        if (!await act({ type: 'sell', item: arg as Good, count: 1 }, 'trade')) return;
        toast(`+${view.town.coins - t.coins} coins`);
        break;
      case 'deliver': {
        if (!await act({ type: 'deliver', lane: index }, 'trade')) return;
        const order = prev.orders[index];
        toast(`+${order.coins} coins · +${order.wood} timber · +${order.tickets} ${order.tickets === 1 ? 'ticket' : 'tickets'}`);
        if (!t.deliveries) open(null);
        break;
      }
      case 'rail':
        active = null; placement = null; onTrain = true; arrival = '';
        sound('tap', t.muted); break;
      case 'album': open('album'); return;
      case 'stop': {
        const s = c.stops[index];
        const reward = [s.coins && `${s.coins} coins`, s.wood && `${s.wood} timber`,
          ...s.goods.map(([g,n]) => `${n} ${goods[g]}`), s.instant && 'Finish crops and batches'].filter(Boolean);
        toast(`${s.name} · ${reward.join(' + ')}`); return;
      }
      case 'roll':
        if (!await act({ type: 'roll' }, 'trade')) return;
        arrival = '';
        break;
      case 'ride':
        if (!await act({ type: 'ride', choice: index }, 'train')) return;
        finishRide(prev, index);
        break;
      case 'build':
        if (!arg || arg === 'fairground') {
          open('build');
          if (arg) sheet.querySelector('[data-project="fair"]')?.scrollIntoView({ block: 'nearest' });
          return;
        }
        if (arg === 'fair' || arg === 'fields') {
          if (!await act({ type: 'build', project: arg }, 'build')) return;
          world.home(); celebrate();
          open(arg === 'fair' ? 'won' : null);
          if (arg === 'fields') toast('Three new fields are ready to plant!');
          return;
        }
        placement = { build: arg as Building }; active = null; break;
      case 'move':
        placement = { move: index }; active = null; break;
      case 'lot': {
        if (!placement) return;
        const item = 'build' in placement ? placement.build : t.lots[placement.move]!;
        const cmd: Command = 'build' in placement ? { type: 'build', project: item, lot: index }
          : { type: 'move', from: placement.move, to: index };
        if (!await act(cmd, 'build')) return;
        if (cmd.type === 'build') celebrate();
        toast(`${places[item]} ${cmd.type === 'build' ? 'is open!' : 'moved.'}`);
        placement = null; world.home(); break;
      }
      case 'motion': case 'sound': if (!await act({ type: name }, 'tap')) return; break;
      case 'download': {
        const bytes = game.checkpoint();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' }));
        link.download = 'harvest-junction.db';
        link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        return;
      }
      case 'reload': location.reload(); return;
      case 'upload': chooseTown(); return;
      case 'replace': case 'reset': {
        if (!saves || (name === 'replace' && !candidate)) return;
        const fresh = name === 'reset' ? createGame(new Uint8Array()) : candidate!;
        try {
          const file = fresh.checkpoint();
          root.inert = true;
          saves.write(file).then(() => location.reload()).catch(error => {
            root.inert = false; failedSave(error); open('settings');
          });
        } catch (error) { toast(message(error)); }
        finally {
          fresh.free();
          candidate = undefined;
        }
        return;
      }
      default: return;
    }
    render();
  }

  controls(el('stage'), world, invoke, phase);
  root.addEventListener('click', event => {
    const target = (event.target as Element).closest<HTMLElement>('[data-act]');
    if (!target || (target.closest('#stage') && event.detail !== 0)) return;
    invoke(target.dataset.act!);
  });
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || riding) return;
    if (event.key === 'Escape') {
      if (placement) open('build');
      else if (active) invoke('close');
      else back();
    }
    if (active || mode() !== 'farm') return;
    if (['1', '2', '3'].includes(event.key)) invoke(`seed:${c.crops[Number(event.key) - 1][0]}`);
    if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      if (ready(view.town, now())) invoke('harvest');
      else if (view.town.plots.some(p => p === null)) invoke('sow');
    }
  });
  let last = now();
  const tick = () => {
    if (document.hidden || last === now()) return;
    const time = now(), t = view.town;
    if (freight(t.journey, c, time) !== freight(t.journey, c, last) ||
        t.plots.some(p => p && (p.ready <= time) !== (p.ready <= last)) ||
        Object.values(t.batches).some(b => (b.ready <= time) !== (b.ready <= last))) render(time);
    else world.sync(t, time, c.stops.length);
    root.querySelectorAll<HTMLElement>('[data-until]').forEach(item => {
      item.textContent = `${Math.max(0, Number(item.dataset.until) - time)}s`;
    });
    last = time;
  };
  document.addEventListener('visibilitychange', tick);
  wide.addEventListener('change', () => render());
  window.setInterval(tick, 250);
  render();
  if (recovered) toast('Recovered the previous Turso save.', 4200);
  el('boot').hidden = true;
}

async function boot() {
  root.insertAdjacentHTML('beforebegin', sprites);
  const c = await loadEngine();
  let town: Awaited<ReturnType<typeof Saves.load>>;
  try {
    town = await Saves.load();
  } catch (error) {
    console.error('Could not load the town', error);
    el('loading').textContent = `Cannot open the local town. ${message(error)}`;
    el('recovery').innerHTML = '<button class="go" id="retry">Retry</button><button class="secondary" id="guest">Play without saving</button>';
    el('retry').onclick = () => location.reload();
    el('guest').onclick = () => {
      try { play(createGame(new Uint8Array()), null, c, message(error), false); }
      catch (failure) { fatal(failure); }
    };
    return;
  }
  play(town.game, town.saves, c, '', town.recovered);
  if (import.meta.env.PROD && import.meta.env.MODE !== 'portable' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline caching unavailable', error));
  }
}

function fatal(error: unknown) {
  console.error(`Could not start ${gameName}`, error);
  el('loading').textContent = `${gameName} needs WebGL 2 and WebAssembly. ${message(error)}`;
  el('recovery').innerHTML = '<button class="go" id="retry">Reload</button>';
  el('retry').onclick = () => location.reload();
}

void boot().catch(fatal);
