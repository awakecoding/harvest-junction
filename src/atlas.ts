import { icon } from './art';
import { amount, button, currency, how, ingredients, objective, timer } from './book';
import { freight, gameName, goods, waiting, type Atlas, type Catalog, type Goal, type Partner, type Steward, type View } from './game';

function totalLabel(n: number, noun: string) {
  return `${n.toLocaleString('en')} ${noun}${n === 1 ? '' : 's'}`;
}

export function councilBook(view: View, c: Catalog) {
  const seats = view.chapter.seats, ranks = view.town.journey.council;
  const people: [Steward, 'Pip' | 'Bea' | 'Otto', string][] = [
    ['pip', 'Pip', `Earn ${c.parcel_bonus} extra coins on every resident order.`],
    ['bea', 'Bea', 'Pick one extra crop from every plot.'],
    ['otto', 'Otto', 'Collect one extra item from each workshop batch.']
  ];
  return `<div class="sheet-head"><h2 id="sheet-title" tabindex="-1">Town council</h2>
    ${button('close', 'Close council', icon('close'), 'round close')}</div>
    <div class="pages">
      <p><strong>${totalLabel(seats, 'seat')} available.</strong> Each appointment is permanent. Appoint the same person again to increase their bonus. The next seat opens at level ${(view.chapter.index + 1) * c.county_size + 1}.</p>
      ${people.map(([id, name, benefit]) => `<article class="member"><header>${icon(name)}<h3>${name}</h3><strong>${totalLabel(ranks[id], 'seat')}</strong></header>
        <p>${benefit}</p>${seats ? button(`appoint:${id}`, `Appoint ${name}`, `Appoint ${name}`) : ''}</article>`).join('')}
      ${button('journey', 'Return to journey', 'Return to journey', 'secondary')}
    </div>`;
}

function action(view: View, g: Goal) {
  const t = view.town;
  switch (g.kind) {
    case 'harvest': return button(g.crop ? `need:${g.crop}` : 'point', 'Go to fields', 'Go to fields');
    case 'orders': return button('orders', 'Open orders', 'Open orders');
    case 'ride': return t.tickets || t.rail.rolls ? button('rail', 'Board train', 'Board train') :
      button('orders', 'Earn a ticket', 'Earn a ticket', 'secondary');
    case 'craft': return button(`need:${g.item}`, how[g.item], how[g.item]);
    case 'trade': return button(`map:${g.town}`, g.title, g.title);
    case 'cargo': case 'restore': {
      if (g.number === 50 && !t.fairs) return button('build:fairground', 'Host the Clover Fair', 'Host the Clover Fair', 'secondary');
      const missing = g.needs.find(([item, quantity]) => t.stock[item] < quantity);
      if (missing) return button(`need:${missing[0]}`, how[missing[0]], how[missing[0]], 'secondary');
      if (t.coins < g.coins || t.wood < g.wood) return button('orders', 'Earn supplies', 'Earn coins & timber', 'secondary');
      const title = g.kind === 'cargo' ? 'Send crate' : `Restore ${g.title}`;
      return button(`complete:${g.number}`, title, title);
    }
  }
}

export function journeyBook(view: View, c: Catalog, time: number) {
  const { town: t, chapter: { goal: g, index, county, road } } = view;
  const j = t.journey;
  const newWorks = road.find(level => level.number > g.number && level.kind === 'restore');
  const hasWork = t.plots.some(p => p && p.ready > time) || Object.values(t.batches).some(b => b.ready > time);
  const total = freight(j, c, time);
  const title = g.kind === 'trade' ? 'Send a shipment' : objective(g);
  const reward = `${amount('star', g.stars, 'stars')}${currency(g.payout, 0)}`;
  return `<div class="sheet-head"><h2 id="sheet-title" tabindex="-1">Level ${j.level.toLocaleString('en')}</h2>
      <span class="star-bank">${amount('star', j.stars, 'stars')}</span>
      ${button('close', 'Close journey', icon('close'), 'round close')}</div>
    <div class="pages journey-pages">
      <div class="county-caption">${icon('atlas')} ${county} · County ${index + 1}</div>
      <ol class="road" aria-label="Current chapter">${road.map(level => {
        const past = level.number < j.level;
        const label = past ? icon('check') : level.kind === 'restore' ? icon('build') : '';
        return `<li aria-label="Level ${level.number}: ${level.title}${past ? ', complete' : ''}"
          class="${past ? 'past' : level.number === j.level ? 'current' : ''}">${label}</li>`;
      }).join('')}</ol>
      <section class="mission">
        <h3>${g.title}</h3><p>${g.story}</p>
        ${g.kind === 'restore' ? `<div class="price">Repair cost <span class="payout">${currency(g.coins, g.wood)}</span></div>` :
          g.kind === 'cargo' ? '' : `<div class="price">${title}<b>${j.progress} / ${g.target}</b></div>
            <progress max="${g.target}" value="${j.progress}" aria-label="Level progress"></progress>`}
        ${g.needs.length ? ingredients(t, g.needs) : ''}
        ${action(view, g)}
        <div class="mission-reward">Reward ${reward}</div>
      </section>
      ${newWorks ? `<div class="up-next">${icon('build')}<span>Next restoration<strong>Lv ${newWorks.number} · ${newWorks.title}</strong></span></div>` : ''}
      ${button('map', 'Trade map', `${icon('atlas')}Trade map${total ? ` · ${total} waiting` : ''}`, 'secondary')}
      ${j.level > 4 ? button('council', 'Town council', `${icon('Bea')}Town council${view.chapter.seats ? ` · ${view.chapter.seats} free` : ''}`, 'secondary') : ''}
      ${hasWork ? button('rush', 'Finish crops and batches for one star', `Finish crops & batches · ${amount('star', 1, 'star')}`, 'secondary', j.stars === 0) : ''}
      <p class="footnote">${totalLabel(j.trades, 'trade')} · ${totalLabel(t.deliveries, 'order')} · ${totalLabel(t.fairs, 'fair')}</p>
      ${button('help', 'Open field guide', 'Field guide', 'move')}
    </div>`;
}

const stops = [[103, 115], [115, 332], [300, 69], [475, 334], [494, 122]];
const tracks = [
  'M293 248 Q177 244 170 196 T103 119',
  'M300 240 Q266 385 115 330',
  'M304 245 C370 172 235 161 300 71',
  'M300 250 Q375 375 475 335',
  'M300 248 Q390 215 427 175 T493 124'
];

function hamlet(kind: number, open: boolean) {
  const roof = ['#a5482c', '#cf3b2e', '#317390', '#ea7334', '#59599a', '#267d65'][kind];
  const cabin = `<path fill="#ffe3ac" d="M-32 8v-30l23-17 28 16v31Z"/>
    <path fill="${roof}" d="M-39-22-10-48 26-23 21-17-9-35-34-16Z"/>
    <path fill="#674126" d="M-14 8v-18h11V8"/><path fill="#469caa" d="M-27-13h8v9h-8Zm29 0h9v9H2Z"/>`;
  const detail = [
    `<path fill="#c97b36" d="M10 7v-20h27V7Z"/><circle cx="13" cy="-2" r="8" fill="#ffda89"/>
      <circle cx="30" cy="-2" r="8" fill="#ffda89"/><circle cx="22" cy="-14" r="8" fill="#ffda89"/>`,
    `<path fill="#fff4dc" d="M8 7 16-46h13L38 7Z"/><path fill="#e65342" d="m11-8 3-13h19l2 13ZM10-41v-13l12-9 13 9v13Z"/>
      <path fill="#ffe570" d="M15-51h15v7H15Z"/>`,
    `<path fill="#a77651" d="M7-19v-34h11v35m6 6v-31h11v32"/><path fill="#a7bac5" d="M0 9 12-10 39-13 44 4l-24 6Z"/>
      <path fill="#f8ffff" d="M11-10 23-5l16-8-13-5Z"/>`,
    `<path fill="#e05932" d="m14-18-4-15 9 3 7-16 6 17 10-4-7 15L22-7Z"/>
      <path stroke="#82412c" d="M24-18v24"/><path fill="#f5a337" d="M12-9h26l-5 17H17Z"/>`,
    `<path fill="#b7deda" d="m6-34 15-14 16 15V8H6Z"/><path fill="#685595" d="M2-34 21-55l20 21Z"/>
      <circle cx="21" cy="-21" r="9" fill="cornsilk"/><path fill="none" d="M21-27v6h5M16 8V-3h10V8"/>`,
    `<path fill="#fbcc68" d="M3-5h31V8H3Z"/><path fill="#eb553a" d="M-2-9 6-22h25l8 13Z"/><path stroke="#fff8d9" d="m16-20-2 9m11-9 2 9"/>`
  ][kind];
  return `<g stroke="#654025" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.9">
    <ellipse rx="53" ry="14" cy="6" fill="#79953e" stroke="none"/>
    <ellipse rx="50" ry="12" cy="2" fill="#f6d288" stroke="none"/>
    ${cabin}${detail}${open ? '' : '<path stroke="#86572b" stroke-width="7" d="m-22-11 19 14m-19 0 19-15"/>'}</g>`;
}

function mapArt(atlas: Atlas, chosen: number) {
  const season = atlas.index % 4;
  const ground = ['#b6d974', '#efd280', '#c1dccf', '#e6ce96'][season];
  const grove = ['#4b9c50', '#d87b3c', '#508b85', '#dc806a'][season];
  const river = season % 2 ? 'M-14 190Q176 245 230 154T423 113 630 42' : 'M-10 435Q226 423 218 316T129 60 89-16';
  const elements = atlas.towns.map((p,i) => {
    const [x, y] = stops[i];
    return `<g transform="translate(${x} ${y})" class="${p.open ? 'connected' : 'derelict'}">
      ${chosen === i ? '<ellipse rx="65" ry="27" cy="1" fill="#fff0a1" stroke="#c37126" stroke-width="4"/>' : ''}${hamlet(i, p.open)}</g>`;
  }).join('');
  const lines = tracks.map((d, i) => `<g class="railway ${atlas.towns[i].open ? 'open' : ''} ${i === chosen ? 'chosen' : ''}">
    <path d="${d}" stroke="#896540" stroke-width="12"/><path d="${d}" stroke="#fff3b7" stroke-width="6" stroke-dasharray="3 7"/>
    ${atlas.towns[i].open ? `<path class="car" d="${d}" stroke="${i === chosen ? '#ff592c' : '#215d50'}" stroke-width="12" stroke-dasharray="10 290" pathLength="300" stroke-linecap="round"/>` : ''}</g>`).join('');
  const trees = [[32,53],[160,51],[184,72],[261,156],[380,77],[415,64],[535,46],[568,75],
    [79,230],[108,210],[132,235],[225,268],[378,260],[543,224],[568,248],[57,401],
    [174,410],[267,387],[293,374],[348,406],[416,419],[537,398],[579,378]];
  return `<svg class="county-art" aria-hidden="true" viewBox="0 0 600 450">
    <path fill="${ground}" d="M0 0H600V450H0Z"/>
    <path fill="#faff9f" opacity=".28" d="M0 68Q90 19 233 80T600 10V205Q475 117 325 179T0 211Z"/>
    <path fill="#568943" opacity=".22" d="M0 280Q139 211 248 320T600 227V450H0Z"/>
    <path d="${river}" fill="none" stroke="#fce99b" stroke-width="51"/><path d="${river}" fill="none" stroke="#5fc5d2" stroke-width="39"/>
    <path d="${river}" fill="none" stroke="#acede4" stroke-width="4" stroke-dasharray="14 25"/>
    ${[[235,53],[282,39],[352,57],[405,53]].map(([x,y])=>`<g transform="translate(${x} ${y})"><path fill="#7d9d9d" d="M-42 11 0-62l36 73Z"/><path fill="#fffae6" d="M-20-27 0-62l16 34-9-3-10 8-7-10Z"/></g>`).join('')}
    ${trees.map(([x,y],i)=>`<g transform="translate(${x} ${y}) scale(${.7+(i%4)*.14})">
      <ellipse cy="5" rx="19" ry="7" fill="#456b3d" opacity=".27"/><path stroke="#8a5228" stroke-width="6" d="M0 7V-22"/>
      <path fill="${grove}" d="M-17-5-7-23h-7L0-46l14 23H7L17-5Z"/><path fill="#fffdaf" opacity=".35" d="M-14-23 0-46V-5h-17l10-18Z"/></g>`).join('')}
    <g fill="none">${lines}</g>${elements}
    <g transform="translate(300 246) scale(1.12)">${hamlet(5, true)}</g>
  </svg>`;
}

function mapBoard(a: Atlas, chosen: number) {
  return `<div class="map-board">${mapArt(a, chosen)}
    ${a.towns.map((p,i) => `<button class="town-pin ${p.open ? '' : 'shut'}" data-act="visit:${i}"
      aria-label="${p.name}, ${p.open ? goods[p.trade] : `opens after level ${p.milestone}`}"
      aria-pressed="${chosen === i}" style="left:${stops[i][0]/6}%;top:${stops[i][1]/4.5}%">
      <span>${icon(p.open ? p.trade : 'lock')}${p.name}</span></button>`).join('')}
    <button class="town-pin hub" data-act="journey" aria-label="${gameName} journey"><span>${icon('clover')}${gameName}</span></button>
  </div>`;
}

function offers(partner: Partner, view: View) {
  const t = view.town;
  if (!partner.open) return `<div class="closed-route">${icon('lock')}<h3>Route closed</h3>
    <p>Complete level ${partner.milestone} to reopen this line. Its ${partner.business.toLowerCase()} will supply ${goods[partner.trade].toLowerCase()}.</p>
    ${button('journey', 'Show current job', 'See current job')}</div>`;
  return partner.offers.map((deal, i) => {
    const lack = deal.needs.find(([g, n]) => t.stock[g] < n);
    return `<section class="deal"><header><h3>${i ? 'Premium freight' : 'Farm cart'}</h3>
      <span>${amount(partner.trade, deal.amount, goods[partner.trade])}${currency(deal.coins, deal.wood)}</span></header>
      ${ingredients(t, deal.needs)}
      ${lack ? button(`need:${lack[0]}`, how[lack[0]], how[lack[0]], 'secondary') :
        button(`exchange:${i}`, `Trade for ${goods[partner.trade]} ×${deal.amount}`, `Trade for ${goods[partner.trade].toLowerCase()} ×${deal.amount}`)}
    </section>`;
  }).join('');
}

function crews(view: View, c: Catalog, chosen: number, partner: Partner, time: number) {
  const j = view.town.journey, crew = j.crews[chosen], rank = crew?.rank ?? 0;
  if (!partner.open) return '';
  if (j.level <= c.crew_unlock) return `<p class="footnote">Restore the freight shed at level ${c.crew_unlock} to hire a crew.</p>`;
  const next = c.crew_costs[rank], pending = waiting(crew, c, time);
  const title = rank ? `Crew rank ${rank}` : 'Standing deliveries';
  const nextTime = crew ? crew.since + (Math.floor(pending / rank) + 1) * c.freight_seconds : 0;
  return `<section class="crew"><header><h3>${title}</h3>${amount('star', j.stars, 'stars')}</header>
    <p>${rank || 1} ${goods[partner.trade].toLowerCase()} every ${c.freight_seconds}s, even offline. No goods taken from your barn.
      ${crew ? (pending >= c.freight_cap * rank ? 'Depot full.' : `Next in ${timer(nextTime, time)}.`) : ''}</p>
    ${pending ? button('unload', 'Unload all freight', `Unload all · ${freight(j, c, time)} goods`) :
      !next ? '<strong>Fully trained</strong>' : button('hire', rank ? 'Train crew' : 'Hire crew',
        `${rank ? 'Train crew' : 'Hire crew'} · ${amount('star', next, 'stars')}`, 'secondary', j.stars < next)}
    </section>`;
}

export function tradeMap(view: View, a: Atlas, c: Catalog, chosen: number, time: number) {
  const t = view.town, p = a.towns[chosen], total = freight(t.journey, c, time), here = view.chapter.index;
  const region = a.index;
  return `<div class="sheet-head"><h2 id="sheet-title" tabindex="-1">Trade routes</h2>
    ${button('journey', 'Journey book', `Lv ${t.journey.level.toLocaleString('en')}`, 'journey-tab')}
    ${button('close', 'Close trade map', icon('close'), 'round close')}</div>
    <div class="trade-layout">
      <div class="atlas">
        <div class="county-pager">${button('county:-1', 'Previous county', icon('arrow'), 'map-prev', region === 0)}
          <div><h3>${a.name}</h3><span>County ${region + 1} of ${here + 1} · ${a.towns.filter(p => p.open).length}/5 open</span></div>
          ${button('county:1', 'Next county', icon('arrow'), 'map-next', region >= here)}</div>
        ${mapBoard(a, chosen)}
        <div class="map-footer">${region !== here ? button('latest', 'Return to latest county', 'Latest county', 'move') : ''}
          ${total ? button('unload', 'Unload waiting freight', `${icon('train')}Unload ${total} · ${currency(total * c.freight_coins, 0)}`, 'go') :
            `<span>${totalLabel(t.journey.trades, 'trade')} · ${totalLabel(t.journey.crews.filter(Boolean).length, 'crew')}</span>`}</div>
      </div>
      <div class="pages market">
        <div class="shop-sign">${icon(p.trade)}<div><h3>${p.name}</h3><span>${p.business} · ${t.stock[p.trade]} in barn</span></div></div>
        ${offers(p, view)}${crews(view, c, chosen, p, time)}
      </div>
    </div>`;
}
