/** Touch, mouse and keyboard. Coordinates always refer to the stage, which may be rotated. */
export const touch = matchMedia('(pointer: coarse)').matches;

export class Input {
  moveX = 0; moveY = 0; jump = false; act = false; /** act pressed since the last query */ tap = false; pause = false;
  lookX = 0; lookY = 0; rotated = false; w = 0; h = 0; active = false;
  private keys = new Set<string>(); private stickId = -1; private sx = 0; private sy = 0; private actId = -1;
  private looks = new Map<number, [number, number]>();

  constructor(private stage: HTMLElement, area: HTMLElement, private stick: HTMLElement, private knob: HTMLElement, private actBtn: HTMLElement, jumpBtn: HTMLElement) {
    this.layout();
    for (const e of ['resize', 'orientationchange']) addEventListener(e, () => { this.layout(); setTimeout(() => this.layout(), 350); });
    for (const e of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(e, x => x.preventDefault(), { passive: false });
    for (const b of [area, actBtn, jumpBtn]) b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    area.addEventListener('pointerdown', e => {
      hold(area, e); const [x, y] = this.map(e);
      if (e.pointerType !== 'mouse' && x < this.w * 0.42 && this.stickId < 0) { this.stickId = e.pointerId; this.sx = x; this.sy = y; this.showStick(x, y); }
      else this.looks.set(e.pointerId, [x, y]);
    });
    actBtn.addEventListener('pointerdown', e => { hold(actBtn, e); this.act = this.tap = true; this.actId = e.pointerId; this.looks.set(e.pointerId, this.map(e)); actBtn.classList.add('on'); });
    jumpBtn.addEventListener('pointerdown', e => { hold(jumpBtn, e); this.jump = true; this.looks.set(e.pointerId, this.map(e)); jumpBtn.classList.add('on'); });
    addEventListener('pointermove', e => {
      const [x, y] = this.map(e);
      if (e.pointerId === this.stickId) {
        let dx = x - this.sx, dy = y - this.sy; const d = Math.hypot(dx, dy), max = 48;
        if (d > max) { dx *= max / d; dy *= max / d; }
        this.knob.style.transform = `translate(${dx}px,${dy}px)`;
        const live = d < 7 ? 0 : 1; this.moveX = (dx / max) * live; this.moveY = (-dy / max) * live;
      } else { const p = this.looks.get(e.pointerId); if (p) { this.lookX += (x - p[0]) * 0.0062; this.lookY += (y - p[1]) * 0.0048; p[0] = x; p[1] = y; } }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.stickId) { this.stickId = -1; this.moveX = this.moveY = 0; this.showStick(); }
      if (e.pointerId === this.actId) { this.actId = -1; this.act = false; actBtn.classList.remove('on'); }
      this.looks.delete(e.pointerId); jumpBtn.classList.remove('on');
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('keydown', e => {
      if (!this.active || (e.target as HTMLElement).tagName === 'INPUT') return;
      this.keys.add(e.code); if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
      if (e.code === 'Space') { this.jump = true; e.preventDefault(); }
      if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') { this.act = this.tap = true; }
      if (e.code === 'KeyP' || e.code === 'Escape') this.pause = true;
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (['KeyE', 'KeyF', 'Enter'].includes(e.code)) this.act = false; });
    addEventListener('blur', () => this.reset());
  }
  axes(): [number, number] {
    const k = (...c: string[]) => (c.some(x => this.keys.has(x)) ? 1 : 0);
    let x = this.moveX + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = this.moveY + k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (k('ShiftLeft', 'ShiftRight')) { x *= 0.4; y *= 0.4; }
    const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y];
  }
  reset() {
    this.keys.clear(); this.looks.clear(); this.stickId = this.actId = -1; this.moveX = this.moveY = this.lookX = this.lookY = 0;
    this.jump = this.act = this.tap = this.pause = false; this.actBtn.classList.remove('on'); this.showStick();
  }
  private showStick(x?: number, y?: number) {
    this.knob.style.transform = ''; this.stick.classList.toggle('on', x !== undefined);
    this.stick.style.left = x === undefined ? '' : `${x}px`; this.stick.style.top = y === undefined ? '' : `${y}px`;
  }
  map(e: PointerEvent): [number, number] { return this.rotated ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; }
  /** Position inside an element from 0 to 1, also when the stage is rotated */
  local(e: PointerEvent, el: HTMLElement): [number, number] {
    const r = el.getBoundingClientRect(), c = (v: number) => Math.max(0, Math.min(1, v));
    return this.rotated ? [c((e.clientY - r.top) / r.height), c((r.right - e.clientX) / r.width)] : [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)];
  }
  onLayout = () => {};
  /** Phone held upright: the stage is turned, so the game still runs in landscape. */
  private layout() {
    this.rotated = touch && innerHeight > innerWidth;
    this.w = this.rotated ? innerHeight : innerWidth; this.h = this.rotated ? innerWidth : innerHeight;
    this.stage.style.width = `${this.w}px`; this.stage.style.height = `${this.h}px`; this.stage.classList.toggle('rot', this.rotated); this.onLayout();
  }
}
function hold(el: HTMLElement, e: PointerEvent) { try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } }
