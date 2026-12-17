import { die, icon, projectArt, type Icon } from './art';
import { affordable, destination, enough, freight, gameName, goods, places, ready, stamps, type Building, type Bundle,
  type Catalog, type Crop, type Goal, type Good, type Order, type Plan, type Recipe, type Stop, type Town, type View } from './game';
import { lotsNames } from './layout';

export type Sheet = 'orders' | 'make' | 'barn' | 'build' | 'settings' | 'help' | 'won' | 'restart' | 'restore' | 'album';
export type Placement = { build: Building } | { move: number };

const titles: Record<Sheet, string> = {
  orders: 'Orders', make: 'Workshops', barn: 'Barn', build: 'Town works',
  settings: 'Settings', help: 'Field guide', won: 'Clover Fair!', restart: 'Start over?',
  restore: 'Restore a town?', album: 'Railway stamps'
};
const abbreviate = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const count = (n: number) => n >= 10000 ? abbreviate.format(n) : n.toLocaleString('en');
export const timer = (until: number, time: number) => `<span data-until="${until}">${Math.max(0, until - time)}s</span>`;
export const button = (act: string, label: string, content: string, style = 'go', disabled = false) =>
  `<button type="button" data-act="${act}" aria-label="${label}" class="${style}" ${disabled ? 'disabled' : ''}>${content}</button>`;

export const amount = (item: Icon, qty: number, name: string) =>
  `<span class="amount" aria-label="${qty} ${name}">${icon(item)}${count(qty)}</span>`;
export const currency = (coins: number, wood: number, tickets = 0) => [
  coins && amount('coins', coins, 'coins'), wood && amount('wood', wood, 'timber'),
  tickets && amount('tickets', tickets, 'tickets')
].filter(Boolean).join('');

export function topBar(town: Town) {
  const { level, stars } = town.journey;
  const crowded = level >= 100 || [town.coins, town.wood, town.tickets].some(value => value >= 1000);
  return `${button('journey', `${gameName}, level ${level}, ${stars} stars. Open journey`,
    `${icon('clover')}<span class="village-name">${gameName}</span><b class="level-no"><small>Lv</small>${count(level)}</b>`, crowded ? 'brand compact' : 'brand')}
  <div class="wallet">${button('build', `${town.coins} coins`, amount('coins', town.coins, 'coins'), 'resource')}
  ${button('build', `${town.wood} timber`, amount('wood', town.wood, 'timber'), 'resource')}
  ${button('rail', `${town.tickets} rail tickets`, amount('tickets', town.tickets, 'tickets'), 'resource')}
  ${button('settings', 'Settings', icon('gear'), 'settings round')}</div>`;
}

export function objective(g: Goal) {
  switch (g.kind) {
    case 'harvest': return g.crop ? `Pick ${goods[g.crop].toLowerCase()}` : 'Pick ripe plots';
    case 'orders': return 'Send orders';
    case 'ride': return 'Ride the train';
    case 'craft': return `Collect ${goods[g.item].toLowerCase()}`;
    case 'trade': return g.title;
    case 'cargo': return 'Ship a crate';
    case 'restore': return `Restore ${g.title}`;
  }
}

export function guide(view: View) {
  const { town, chapter: { goal } } = view;
  const label = `${objective(goal)}${goal.target > 1 ? ` ${town.journey.progress}/${goal.target}` : ''}`;
  const sub = town.fairs ? `<small>Clover Fair ${town.fairs + 1}</small>` : '';
  return button('journey', `Level ${goal.number}: ${label}`,
    `${icon('Pip')}<span><i>Lv ${count(goal.number)} · </i>${label}${sub}</span>${icon('arrow')}`, 'prompt');
}

function nav(act: string, name: string, item: Icon, badge: number | string = 0) {
  return button(act, name, `${icon(item)}<span>${name}</span>${badge ? `<b class="badge">${badge}</b>` : ''}`, `nav ${act}`);
}

export function tools(view: View, catalog: Catalog, seed: Crop, time: number) {
  const { town: t } = view;
  const ripe = ready(t, time), empty = t.plots.filter(p => !p).length;
  const next = Math.min(...t.plots.flatMap(p => p ? [p.ready] : []));
  const batch = Object.values(t.batches).filter(b => b.ready <= time).length;
  const seeds = catalog.crops.map(([crop, seconds]) =>
    `<button data-act="seed:${crop}" class="seed" aria-label="${goods[crop]} seeds, ${seconds} seconds, ${t.stock[crop]} in barn"
       aria-pressed="${crop === seed}">${icon(crop)}<span>${count(t.stock[crop])}</span></button>`).join('');
  const bulk = ripe ? button('harvest', `Pick all ${ripe} ripe plots`, `${icon('basket')}<span>Pick all</span>`, 'bulk')
    : empty ? button('sow', `Plant ${goods[seed]} on all ${empty} empty plots`, `${icon('sow')}<span>Plant all</span>`, 'bulk plant')
    : button('journey', 'Next harvest and speed-up options', `${icon('water')}<span>${timer(next, time)}</span>`, 'bulk wait');
  const cargo = freight(t.journey, catalog, time);
  return `<div class="side left">${nav('barn', 'Barn', 'barn')}${nav('make', 'Make', 'make', batch)}
      ${nav('map', 'Trade', 'atlas', cargo || (view.chapter.goal.kind === 'trade' ? '!' : 0))}</div>
    <div class="seeds">${seeds}${bulk}</div>
    <div class="side right">${nav('orders', 'Orders', 'orders', view.orders.filter(o => enough(t, o.needs)).length)}
      ${nav('build', 'Build', 'build', view.plans.some(p => affordable(view, p)) ? '!' : '')}
      ${nav('rail', 'Train', 'train', t.rail.rolls ? '!' : t.tickets)}</div>`;
}

export function placeTools(t: Town, site: Placement) {
  const building = 'build' in site ? site.build : t.lots[site.move]!;
  return `<div class="place-panel">${icon(projectArt[building])}<strong>${'build' in site ? 'Place' : 'Move'} ${places[building]}</strong>
    <div class="choices">${lotsNames.map((name, i) => {
      if (('move' in site && i === site.move) || ('build' in site && t.lots[i])) return '';
      return button(`lot:${i}`, `Choose ${name}`, `${i + 1}. ${name}`, 'go small');
    }).join('')}</div>${button('cancel', 'Cancel placement', icon('close'), 'round close')}</div>`;
}

export function prize(stop: Stop) {
  return `${currency(stop.coins, stop.wood)}${stop.goods.map(([g, n]) => amount(g, n, goods[g])).join('')}
    ${stop.instant ? `<span class="amount">${icon('sun')}Finish now</span>` : ''}`;
}

export function rewardIcon(stop: Stop): Icon {
  return stop.instant ? 'sun' : stop.wood ? 'wood' : stop.coins ? 'coins' : stop.goods[0][0];
}

export function railTools(t: Town, c: Catalog, riding: boolean, arrival: string) {
  const r = t.rail;
  let actions: string;
  if (riding) actions = `<strong class="enroute">${icon('train')}Next stop: ${c.stops[r.position].name}</strong>`;
  else if (r.rolls) {
    actions = r.rolls.map((n, i) => {
      const d = destination(r, i, c.stops.length), stop = c.stops[d.index];
      return button(`ride:${i}`, `Ride ${n} stops to ${stop.name}`, `${die(n)}<span>${stop.name}
        <span class="payout">${prize(stop)}${d.lap ? '<b>+ lap</b>' : ''}</span></span>`, 'route');
    }).join('');
  } else if (t.tickets) {
    actions = button('roll', 'Roll for one ticket', `${die(5)}Roll <span>1 ${icon('tickets')}</span>`, 'go roll');
  } else actions = button('orders', 'Earn tickets with orders', `${icon('orders')}Get tickets`, 'go roll');
  const headline = r.rolls ? 'Pick a destination' : !t.tickets ? 'Complete an order for a ticket' : 'One ticket, two routes';
  return `<div class="rail-panel">${!riding ? `<div class="rail-msg">${arrival || headline}</div>` : ''}
    <div class="routes">${actions}</div></div>`;
}

export function railHeader(t: Town, c: Catalog, riding: boolean) {
  return `<div class="trip-info">${button('back', 'Back to farm', `${icon('sow')}Farm`, 'back', riding)}
    <span>${t.rail.laps} ${t.rail.laps === 1 ? 'lap' : 'laps'}</span>
    ${button('album', 'Railway stamp book', `${icon('star')}${stamps(t.rail)}/${c.stops.length}`, 'album', riding)}</div>`;
}

export const how: Record<Good, string> = {
  wheat: 'Plant wheat', carrot: 'Plant carrots', berry: 'Plant berries', flour: 'Mill flour',
  egg: 'Feed hens', milk: 'Get milk', bread: 'Bake bread', cake: 'Bake a cake',
  furniture: 'Trade for furniture', fish: 'Trade for fish', iron: 'Trade for iron',
  syrup: 'Trade for syrup', cloth: 'Trade for cloth', chowder: 'Cook chowder',
  tools: 'Forge tools', waffles: 'Cook waffles', lantern: 'Make lanterns'
};

function ingredient(t: Town, [good, n]: [Good, number]) {
  const have = t.stock[good];
  return button(`need:${good}`, `${goods[good]}: ${have} of ${n}. ${how[good]}`,
    `${icon(good)}<span>${goods[good]}<strong>${count(have)} / ${n}</strong></span>${have >= n ? icon('check') : ''}`,
    `ingredient ${have >= n ? 'full' : ''}`);
}

export function ingredients(t: Town, needs: Bundle) {
  return `<div class="ingredients">${needs.map(pair => ingredient(t, pair)).join('')}</div>`;
}

function fulfill(t: Town, needs: Bundle, action: string, text: string) {
  const missing = needs.find(([g, n]) => t.stock[g] < n);
  return missing ? button(`need:${missing[0]}`, how[missing[0]], how[missing[0]], 'secondary')
    : button(action, text, text);
}

function delivery(t: Town, o: Order, lane: number) {
  const person = (['Pip', 'Bea', 'Otto'] as const)[lane];
  return `<article class="order">
    <header>${icon(person)}<h3>${o.name}</h3><div class="payout">${currency(o.coins, o.wood, o.tickets)}</div></header>
    ${ingredients(t, o.needs)}
    ${fulfill(t, o.needs, `deliver:${lane}`, `Send to ${o.name}`)}
  </article>`;
}

function workshop(t: Town, recipe: Recipe, time: number) {
  const { station, item, seconds, amount, needs } = recipe;
  const batch = t.batches[station];
  if (batch && batch.item !== item) return '';
  const missing = station === 'bakery' && !t.lots.includes('bakery') ? 'Bakery' :
    (station === 'dairy' || item === 'cake') && !t.lots.includes('dairy') ? 'Dairy' : '';
  const label = `${goods[item]} ×${amount + t.journey.council.otto}`;
  const verb = station === 'coop' ? 'Feed hens' : `Make ${label}`;
  const action = batch ? (batch.ready <= time ? button(`collect:${station}`, `Collect ${goods[item]}`, `Collect ${label}`)
    : `<div class="cooking">${icon('sun')} Ready in ${timer(batch.ready, time)}</div>`)
    : missing ? button('build', `Build the ${missing}`, `Build the ${missing}`, 'secondary')
    : fulfill(t, needs, `produce:${item}`, `${verb} · ${seconds}s`);
  return `<article class="work" data-item="${item}"><header>${icon(item)}
    <h3>${places[station]}</h3><strong>${label}</strong></header>${batch ? '' : ingredients(t, needs)}${action}</article>`;
}

function project(view: View, plan: Plan, c: Catalog) {
  const { project: name, coins, wood, owned, needs } = plan, t = view.town;
  const descriptions = {
    cottage: `Welcome a family. Each delivery pays ${c.cottage_bonus} more coins.`,
    fields: 'Open three more plots beside the existing fields.',
    dairy: 'Feed carrots to the cows for fresh milk.',
    bakery: 'Bake bread and strawberry shortcakes.',
    fair: 'Open the carousel and earn three tickets. Every fair brings a new menu.'
  };
  const isFair = name === 'fair';
  const lot = t.lots.findIndex(b => b === name);
  const cost = `<div class="payout">${currency(coins, wood)}</div>`;
  const action = isFair ? (t.fairs ? `Host fair ${t.fairs + 1}` : 'Open the fair')
    : name === 'fields' ? 'Expand fields' : `Build ${places[name]}`;
  let control = button(`build:${name}`, action, action);
  if (owned) {
    control = lot < 0 ? '' : button(`move:${lot}`, `Move ${places[name]}`, `Move from ${lotsNames[lot]}`, 'move');
  } else if (isFair && view.plans.some(p => !p.owned && p.project !== 'fair')) {
    control = '<p class="lock">Finish the other four projects first.</p>';
  } else if (isFair && !t.rail.laps) control = button('rail', 'Finish a lap', 'Finish a railway lap', 'secondary');
  else if (!enough(t, needs)) control = fulfill(t, needs, `build:${name}`, action);
  else if (!affordable(view, plan)) {
    const shortage = [coins > t.coins && `${coins - t.coins} coins`, wood > t.wood && `${wood - t.wood} timber`].filter(Boolean).join(' & ');
    control = button('orders', `Get ${shortage} from orders`, `Need ${shortage}`, 'secondary');
  }
  return `<article data-project="${name}" class="plan ${owned ? 'owned' : ''}">
    <header>${icon(projectArt[name])}<h3>${places[name]}</h3>${owned ? icon('check') : cost}</header>
    <p>${descriptions[name]}</p>${needs.length ? ingredients(t, needs) : ''}${control}</article>`;
}

export function page(sheet: Sheet, view: View, c: Catalog, time: number, saved: boolean) {
  const t = view.town;
  const content = () => {
    switch (sheet) {
      case 'orders':
        return `<p>Send goods for coins, timber and train tickets. Tap an ingredient to find it.</p>
          ${view.orders.map((o, i) => delivery(t, o, i)).join('')}`;
      case 'make':
        return `<p>Start a batch, then tap the goods to collect. The henhouse and mill can work at the same time.</p>
          ${Object.values(t.batches).some(b => b.ready > time) && t.journey.stars ?
            button('rush', 'Finish all work for one star', `Finish all · ${amount('star', 1, 'star')}`, 'secondary quick') : ''}
          ${c.recipes.filter(r => !['forge', 'kitchen'].includes(r.station) || view.available.includes(r.item))
            .map(r => workshop(t, r, time)).join('')}
          ${t.journey.level <= 40 ? button('journey', 'See workshop unlocks', 'New recipes on the journey', 'move') : ''}`;
      case 'barn':
        return `<p>Your barn always has room. Sell surplus here, or earn more by filling orders.</p>
          ${c.prices.filter(([g], i) => i < 8 || view.available.includes(g) || t.stock[g]).map(([g, price]) => `<div class="stock">${icon(g)}<strong>${goods[g]}</strong>
            <b>${count(t.stock[g])}</b>${button(`sell:${g}`, `Sell one ${goods[g]} for ${price} coins`,
              `Sell 1 ${currency(price, 0)}`, 'secondary sale', !t.stock[g])}</div>`).join('')}
          ${button('orders', 'Browse orders', 'Browse orders')}`;
      case 'album': {
        const collected = stamps(t.rail);
        return `<p><strong>${collected} of ${c.stops.length} stops stamped.</strong>
          ${collected === c.stops.length ? `You earned the ${c.album_coins} coin bonus!` :
            `Land on every stop to earn ${c.album_coins} coins. Each lap also pays ${c.lap_coins} coins and ${c.lap_wood} timber.`}</p>
          <div class="stamps">${c.stops.map((stop, i) => {
            const visited = t.rail.stamps & (1 << i);
            return button(`stop:${i}`, `${stop.name}, ${visited ? 'stamped' : 'not yet visited'}`,
              `${icon(rewardIcon(stop))}${stop.name}${visited ? icon('check') : ''}`, `stamp ${visited ? 'visited' : ''}`);
          }).join('')}</div><p>Tap a stamp to see the reward for that stop.</p>
          ${button('close', 'Back to the railway', 'Back to the railway')}`;
      }
      case 'build': {
        const built = view.plans.filter(p => p.owned).length;
        return `<p><strong>${built}/4 projects · ${t.rail.laps ? 'Lap complete' : 'One lap needed'}</strong>
          <br>Build the village and ride a full lap to host the Clover Fair.</p>
          ${button('journey', 'View restoration journey', `${icon('star')}Level ${t.journey.level} · ${view.chapter.goal.title}`, 'move journey-link')}
          ${[...view.plans].sort((a, b) => Number(a.owned) - Number(b.owned)).map(p => project(view, p, c)).join('')}`;
      }
      case 'settings':
        return `<div class="settings-list">
          ${button('sound', 'Toggle sound', `Sound <b>${t.muted ? 'Off' : 'On'}</b>`, 'switch')}
          ${button('motion', 'Toggle reduced motion', `Reduced motion <b>${t.reduced ? 'On' : 'Off'}</b>`, 'switch')}
          ${button('help', 'Open field guide', `How to play ${icon('arrow')}`, 'switch')}
          </div><h3>${gameName} · Level ${t.journey.level}</h3><p>${t.harvests} harvests · ${t.deliveries} orders · ${t.journey.trades} trades · ${t.fairs} fairs</p>
          <p id="save-state">${saved ? 'Turso saves on this device, in this browser. Crops and workshops keep growing while you’re away.' : ''}</p>
          ${button('download', 'Download Turso database', 'Download town file', 'secondary')}
          ${saved ? button('upload', 'Restore a town file', 'Restore a town file', 'secondary') +
            button('restart', 'Start a new town', 'Start a new town', 'move') : button('reload', 'Reload town', 'Reload town', 'move')}`;
      case 'help':
        return `<div class="lesson">${icon('clover')}<div><h3>The ${gameName} journey</h3><p>Tap your level or Pip to see your next job. Picking, collecting, sending orders, trading and riding count automatically during that level. Hand in special cargo and restore landmarks from the journey book.</p></div></div>
          <div class="lesson">${icon('Bea')}<div><h3>Town council</h3><p>Restoring the market and opening each new county earns a seat. Assign it in the journey book to permanently boost local orders, crops or workshops. Bonuses stack.</p></div></div>
          <div class="lesson">${icon('atlas')}<div><h3>Trade between counties</h3><p>At level 4, restore the Old Market. Every town offers a crop exchange and a premium deal. Tap an ingredient to find it. Discover another county every ${c.county_size} levels. Old trade links stay open.</p></div></div>
          <div class="lesson">${icon('star')}<div><h3>Spend your stars</h3><p>Use one star to finish all growing crops and cooking batches, or save stars for freight crews after level ${c.crew_unlock}. Each crew stores up to ${c.freight_cap} trips while you’re away. Unload on the Trade map.</p></div></div>
          <div class="lesson">${icon('basket')}<div><h3>Tend the fields</h3><p>Tap or sweep over ripe crops to pick them. Select a seed, then tap empty soil. Seeds are free. Water a growing plot once to halve its remaining time.</p>
          <p>${c.crops.map(([g,n]) => `${goods[g]} ${n}s`).join(' · ')}</p></div></div>
          <div class="lesson">${icon('orders')}<div><h3>Supply the village</h3><p>Each plot yields ${view.harvest}. Use Make for recipes, then collect the goods. Send orders to earn timber, coins and tickets.</p></div></div>
          <div class="lesson">${icon('train')}<div><h3>Ride the loop</h3><p>Roll one ticket and choose either die. The train moves that many stops. Sun stops finish every crop and batch. Each lap pays ${c.lap_coins} coins and ${c.lap_wood} timber.</p>
          <p>Stamp all ${c.stops.length} stops for ${c.album_coins} coins.</p></div></div>
          <div class="lesson">${icon('fair')}<div><h3>Bring back the fair</h3><p>Use Build to choose lots for your buildings. After four projects and a full lap, supply a picnic to open the carousel.</p></div></div>
          <p>Drag the grass to look around. Pinch to zoom or use + and −. The center button returns to the fields. Keyboard: Tab and Enter, 1–3 for seeds, Space for bulk farming, Escape to go back.</p>
          ${button('back', 'Back to farm', 'Back to the fields')}`;
      case 'won':
        return `<div class="celebrate">${icon('fair')}<h3>${t.fairs === 1 ? 'The carousel is open!' : `Fair number ${t.fairs}!`}</h3>
          <p>You brought the whole valley together. Enjoy your three tickets and a fresh coat of paint on the engine.</p>
          <p>Keep growing, finish the stamp book or supply the next fair’s menu.</p></div>
          ${button('back', 'See the fair', 'See the fair')}${button('rail', 'Ride the train', 'Ride the train', 'secondary')}`;
      case 'restart':
        return `<p>Replace this town, its inventory and railway progress with a new farm on this device.</p>
          ${button('settings', 'Keep the town', 'Keep my town')}${button('reset', 'Confirm new town', 'Replace town', 'move')}`;
      case 'restore':
        return `<p>Replace the current town with the town in this file. The file stays on this device.</p>
          <p id="file-summary"></p>${button('settings', 'Keep my town', 'Keep my town')}
          ${button('replace', 'Confirm restore', 'Restore this town', 'secondary')}`;
    }
  };
  return `<div class="sheet-head"><h2 id="sheet-title" tabindex="-1">${titles[sheet]}</h2>
    ${button('close', 'Close', icon('close'), 'round close')}</div><div class="pages">${content()}</div>`;
}
