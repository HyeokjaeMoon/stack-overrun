/* 7번 보급 상자: 판 중에 맵에 가끔 상자가 생기고, 닿으면 레벨업·비트·체력 중 하나를 준다.
 * 실제 판(start 카메라)에서만 나온다. 시뮬레이션과 고정 장면에는 없다. 난수는 따로 갈라 쓴다. */
import { PAL } from '../01-pixel-render/palette.js';
import { xpNeed } from '../../rules/shop.js';

export const FIRST_AT = 20, EVERY = 30, MAX_CRATES = 3; // 초
const REACH = 16;

const ART = ['..oooooooooo..', '.ohhhhhhhhhho.', 'ohggggggggggho', 'oggggggggggggo', 'oooooowwoooooo', 'ossssowwwwssso', 'osssssowwossso', 'osssssssssssso', 'osssssssssssso', '.oooooooooooo.'];

export default {
  name: '07-supply',

  init(ctx) {
    const { gfx, events } = ctx;
    const atlas = gfx.buildAtlas([
      { name: 'crate', rows: ART, key: { o: PAL.ink, h: PAL.goldHi, g: PAL.gold, s: PAL.goldDk, w: PAL.white } },
      { name: 'mark', rows: ['ooooo', 'owwwo', '.owo.', '..o..'], key: { o: PAL.ink, w: PAL.visor } },
    ], 64);
    const layer = gfx.layer(atlas, 16, { layer: 2, name: 'supply' });
    this.rng = ctx.rng.fork('supply');
    this.crates = [];
    this.next = FIRST_AT;
    ctx.supplies = this.crates;

    gfx.onPlace(() => {
      const bob = (ctx.time.frame >> 4) & 1;
      layer.begin();
      for (const c of this.crates) { layer.push('crate', c.x, c.y); layer.push('mark', c.x, c.y - 12 - bob * 2); }
      layer.end();
    });

    this.toast = (title, text) => {
      const host = document.getElementById('ui');
      if (!host) return;
      host.querySelector('.newbug.supply')?.remove();
      const el = document.createElement('div');
      el.className = 'newbug supply';
      for (const [tag, s] of [['small', title], ['b', text]]) { const part = document.createElement(tag); part.textContent = s; el.append(part); }
      el.addEventListener('animationend', () => el.remove());
      host.append(el);
    };
    this.events = events;
  },

  onCamera() { this.crates.length = 0; this.next = FIRST_AT; },

  open(ctx, c) {
    const { run, player } = ctx;
    let r = this.rng.next();
    let kind = r < 0.2 ? 'level' : r < 0.6 ? 'bits' : 'heal';
    if (kind === 'heal' && player.hp >= player.maxHp) kind = 'bits';
    let text;
    if (kind === 'level') {
      run.xp = Math.max(run.xp, xpNeed(run.level + 1));
      text = '레벨 업!';
    } else if (kind === 'bits') {
      const n = 20 + Math.floor(ctx.enemies.t / 15);
      run.bits += n;
      text = `비트 +${n}`;
    } else {
      const n = Math.round(player.maxHp * 0.35);
      player.heal(n);
      text = `체력 +${n}`;
    }
    this.events.log('supply-open', { kind, x: Math.round(c.x), y: Math.round(c.y) });
    this.toast('보급 상자', text);
  },

  update(ctx) {
    const p = ctx.player, world = ctx.enemies;
    if (p.dead || !world.spawning || !ctx.shop || ctx.shop.sandbox) return;
    if (world.t >= this.next) {
      this.next = world.t + EVERY;
      const a = this.rng.range(0, Math.PI * 2), d = this.rng.range(110, 220);
      if (this.crates.length >= MAX_CRATES) this.crates.shift();
      const c = { x: Math.round(p.x + Math.cos(a) * d * 1.4), y: Math.round(p.y + Math.sin(a) * d * 0.9) };
      this.crates.push(c);
      this.events.log('supply-spawn', c);
    }
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (Math.hypot(c.x - p.x, c.y - p.y) > REACH) continue;
      this.crates.splice(i, 1);
      this.open(ctx, c);
    }
  },
};
