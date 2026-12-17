import type { World, Mode } from './world';
import { barn, coop, depot, fair, field, lots, lotsNames, mill, trainPoint, works } from './layout';
import { destination, enough, goods, places, type Catalog, type Station, type View } from './game';
import { button, rewardIcon, timer, type Placement } from './book';
import { icon } from './art';
import type { Site } from './miniatures';

interface Marker { site: Site; height: number; w: number; h: number; html: string }

export class Pins {
  private previous = '';
  constructor(private host: HTMLElement, private world: World) {}

  draw(view: View, c: Catalog, time: number, mode: Mode, placement: Placement | null, riding: boolean) {
    const t = view.town, rail = t.rail;
    const markers: Marker[] = [];
    const add = (site: Site, height: number, html: string, w = 0, h = 0) => {
      markers.push({ site, height, html, w, h });
    };
    if (mode === 'rail') {
      const choices = rail.rolls?.map((_, i) => destination(rail, i, c.stops.length).index) ?? [];
      c.stops.forEach((stop, i) => {
        const p = trainPoint(i / c.stops.length);
        const choose = choices.indexOf(i), here = i === rail.position, stamped = (rail.stamps & (1 << i)) !== 0;
        const style = `stop ${here ? 'here' : ''} ${choose >= 0 ? 'destination' : ''} ${stamped ? 'stamped' : ''}`;
        const info = `${stop.name}${stamped ? ', stamped' : ''}`;
        add([p.x, p.z], here && !riding ? 3.65 : .32,
          button(choose < 0 ? `stop:${i}` : `ride:${choose}`, choose < 0 ? info : `Choose ${info}`,
            `${icon(rewardIcon(stop))}${choose < 0 ? '' : `<b>${rail.rolls![choose]}</b>`}${stamped ? icon('check') : ''}`,
            style, riding));
      });
    } else if (placement) {
      lots.forEach((site, i) => {
        if (('build' in placement && t.lots[i]) || ('move' in placement && i === placement.move)) return;
        add(site, 1.42, button(`lot:${i}`, `${lotsNames[i]} town lot`, `${i + 1}`, 'lot-pin'));
      });
    } else {
      const workshop = (site: Site, station: Station, y: number, width: number) => {
        const batch = t.batches[station], collect = batch && batch.ready <= time;
        const label = collect ? `Collect ${goods[batch.item]} at ${places[station]}` : places[station];
        const tip = !batch ? '' : `<span class="bubble ${collect ? 'done' : ''}">${icon(batch.item)}
          ${collect ? icon('check') : timer(batch.ready, time)}</span>`;
        add(site, y, button(collect ? `collect:${station}` : `work:${station}`, label, tip, 'spot'), width, 2.13);
      };
      add(barn, 1.52, button('barn', 'Open the red barn', '', 'spot'), 3.32, 3.02);
      add(fair, 1.02, button('build:fairground', 'Clover Fair plaza', '', 'spot'), 2.36, 1.99);
      const hasOrders = view.orders.filter(order => enough(t, order.needs)).length;
      add(depot, 1.44, button('orders', 'Station orders',
        hasOrders ? `<span class="bubble done">${icon('orders')}${hasOrders}</span>` : '', 'spot'), 3.3, 2.65);
      workshop(mill, 'mill', 2.15, 2.79);
      workshop(coop, 'coop', .87, 2.82);
      if (t.journey.level > 10) workshop(works[4], 'kitchen', .84, 1.55);
      else add(works[4], .8, button(t.journey.level > 4 ? 'map' : 'journey', 'Old Market',
        t.journey.level === 4 ? `<span class="bubble done">${icon('build')}</span>` : '', 'spot'), 1.54, 1.21);
      if (t.journey.level > 8) add(works[8], .58, button('map', 'Freight shed', '', 'spot'), 1.8, 1.36);
      if (t.journey.level > 20) workshop(works[20], 'forge', 1.36, 2.3);
      t.lots.forEach((building, i) => {
        if (building === 'bakery' || building === 'dairy') workshop(lots[i], building, 1.27, 2.45);
        else add(lots[i], .81, button('build', building ? 'Rose Cottage' : `Build at ${lotsNames[i]}`, '', 'spot'), 2.04, 1.79);
      });
      const p = trainPoint(rail.position / c.stops.length);
      add([p.x, p.z], 1, button('rail', 'Board the train', '', 'spot'), 2.56, 1.67);
      const point = t.plots.findIndex(p => p && p.crop === 'wheat' && p.ready <= time);
      t.plots.forEach((plant, i) => {
        const ripe = plant && plant.ready <= time;
        const label = !plant ? 'Plant' : ripe ? `Pick ${goods[plant.crop]}` : `${plant.watered ? 'Growing' : 'Water'} ${goods[plant.crop]}`;
        const hint = i === point && t.deliveries === 0 && t.stock.wheat < 4;
        const content = !plant ? '<span class="earth-plus">+</span>' : ripe ?
          (hint ? `<span class="pointer">${icon('arrow')}</span>` : '<span class="glint"></span>') :
          `<span class="grow ${plant.watered ? 'wet' : ''}">${plant.watered ? '' : icon('water')}${timer(plant.ready, time)}</span>`;
        add(field(i), .46, button(`plot:${i}`, `${label} on plot ${i + 1}`, content, `spot plot ${ripe ? 'ripe' : ''}`), 1.86, 1.4);
      });
    }
    const html = markers.map(m => m.html).join('');
    const fingerprint = html.replace(/data-until="(\d+)">\d+s/g, 'data-until="$1">');
    if (this.previous === fingerprint) return;
    this.previous = fingerprint;
    const focused = this.host.contains(document.activeElement) ? document.activeElement?.getAttribute('data-act') : null;
    this.host.innerHTML = html;
    this.world.clearAnchors();
    markers.forEach(({ site, height, w, h }, i) => {
      this.world.anchor(this.host.children[i] as HTMLElement, ...site, height, w, h);
    });
    this.world.positionAnchors();
    if (focused) this.host.querySelector<HTMLElement>(`[data-act="${focused}"]`)?.focus({ preventScroll: true });
  }
}
