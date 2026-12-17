import type { World } from './world';

type Touch = { x: number; y: number };

export function controls(stage: HTMLElement, world: World, invoke: (action: string) => void,
                         phase: (index: number) => string) {
  const touches = new Map<number, Touch>();
  const swept = new Set<number>();
  let action = '', drag = false, multi = false, start: Touch, last: Touch, intent = '';
  const distance = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const tend = (index: number) => {
    if (index < 0 || swept.has(index) || phase(index) !== intent) return;
    swept.add(index);
    invoke(`plot:${index}`);
  };
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const point = { x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, point);
    if (touches.size > 1) { multi = true; return; }
    multi = drag = false;
    swept.clear();
    start = last = point;
    const button = (event.target as Element).closest<HTMLElement>('[data-act]');
    action = button?.dataset.act ?? '';
    intent = action.startsWith('plot:') ? phase(Number(action.slice(5))) : '';
  });
  stage.addEventListener('pointermove', event => {
    if (!touches.has(event.pointerId)) return;
    const p = { x: event.clientX, y: event.clientY };
    const prior = touches.size === 2 ? distance() : 0;
    touches.set(event.pointerId, p);
    if (multi) {
      if (prior > 8) world.zoom(distance() / prior, true);
      return;
    }
    if (!drag && Math.hypot(p.x - start.x, p.y - start.y) < 9) return;
    if (intent) {
      if (!drag) tend(Number(action.slice(5)));
      tend(world.plotAt(p.x, p.y));
    } else world.drag(p.x - last.x, p.y - last.y);
    drag = true;
    last = p;
  });
  stage.addEventListener('pointerup', event => {
    if (!touches.delete(event.pointerId) || multi || drag) return;
    if (action) invoke(action);
  });
  const cancel = (event: PointerEvent) => { touches.delete(event.pointerId); };
  stage.addEventListener('pointercancel', cancel);
  stage.addEventListener('lostpointercapture', cancel);
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    e.preventDefault();
    world.zoom(Math.exp(-e.deltaY * .0017));
  }, { passive: false });
}
