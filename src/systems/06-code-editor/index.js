/* 6번 시스템: 블록 상점, 보관함, 스택 화면.
 * 처치하면 비트와 데이터 조각이 쌓이고, 레벨업하면 게임이 멈추고 상점이 뜬다. Tab 은 스택 화면.
 * (비트·조각의 양, 상자, 난이도 맞추기는 7번 시스템 몫이다. 여기서는 처치하면 바로 들어온다.)
 * 자동 상점은 start 카메라(실제 게임)에서만 열린다. 다른 고정 카메라와 성능 측정(?sync=1)은 장면 확인용이다. */
import { createShop, xpNeed } from '../../rules/shop.js';
import { KINDS } from '../../rules/enemies.js';
import { loadFont } from '../../fonts/font.js';
import { CSS } from './style.js';
import { createView } from './view.js';

export default {
  name: '06-code-editor',

  async init(ctx) {
    await loadFont(); // 첫 UI 를 그리기 전에
    const { gfx, events, run, player, stack: rt } = ctx;
    Object.assign(run, { bits: 0, xp: 0, level: 0 });
    const measuring = new URLSearchParams(location.search).has('sync');
    let live = true;

    const shop = createShop({
      rng: ctx.rng.fork('shop'), events, run,
      getTime: () => ctx.enemies.t,
      onStack: (ids) => rt.setStack(ids),
    });
    this.shop = shop;

    const style = document.createElement('style');
    style.textContent = CSS;
    const root = document.createElement('div');
    root.id = 'ui';
    document.head.append(style);
    document.body.append(root);

    let seen = -1;
    const refresh = () => {
      ctx.paused = !!shop.phase;
      if (shop.version !== seen) { seen = shop.version; view.render(); }
      view.renderMini(rt.stackIds());
    };
    const act = (fn) => (...a) => { fn(...a); refresh(); };
    const actions = {
      pickCategory: act((i) => shop.pickCategory(i)),
      buy: act((i) => shop.buy(i)),
      reroll: act(() => shop.reroll()),
      close: act(() => { view.clearSelection(); shop.close(); }),
      move: act((from, to) => shop.move(from, to)),
      openStack: act(() => { shop.sync(rt.stackIds()); view.clearSelection(); shop.openStack(); }),
      open: act((source) => { shop.sync(rt.stackIds()); view.clearSelection(); shop.open(source); }),
    };
    const view = createView({ root, shop, run, events, actions });
    this.actions = actions;
    this.refresh = refresh;

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'WASD 이동 · Tab 스택';
    root.append(hint);

    // 임시 쓰러짐 화면(결과 화면은 10번 시스템)
    this.dead = () => {
      if (this.deadBox || !player.dead) return;
      const box = document.createElement('div');
      box.className = 'dead';
      box.append('쓰러졌습니다', `생존 ${Math.floor(ctx.enemies.t)}초 · 처치 ${run.kills} · 레벨 ${run.level}`, 'Enter 를 누르면 처음부터');
      root.append(box);
      this.deadBox = box;
    };

    // 처치 → 비트와 데이터 조각
    ctx.enemies.onKill((e) => {
      const k = KINDS[e.kind];
      run.bits += k.bits * (e.elite ? 5 : 1);
      run.xp += k.xp * (e.elite ? 3 : 1);
      if (e.elite) this.chests = (this.chests || 0) + 1;
      rt.signal('pickup');
    });

    // 오른쪽 위: 비트, 레벨, 데이터 조각 막대
    const stat = document.createElement('div');
    stat.className = 'stat';
    stat.innerHTML = '<div class="bits"></div><div class="lv"><span></span><i><b></b></i></div>';
    root.append(stat);
    const [bitsEl, lvEl, barEl] = ['.bits', '.lv span', '.lv b'].map((q) => stat.querySelector(q));
    let statSig = '';
    this.drawStat = () => {
      const f = Math.min(100, Math.floor((run.xp / xpNeed(run.level + 1)) * 100));
      const sig = `${Math.floor(run.bits)},${run.level},${f}`;
      if (sig === statSig) return;
      statSig = sig;
      bitsEl.textContent = `${Math.floor(run.bits)} 비트`;
      lvEl.textContent = `레벨 ${run.level}`;
      barEl.style.width = `${f}%`;
    };

    // 화면 배율에 맞춰 HTML 층을 게임 화면 위에 놓는다
    let placed = '';
    this.place = () => {
      const p = gfx.toCss(0, 0);
      const key = `${p.x},${p.y},${p.s}`;
      if (key === placed) return;
      placed = key;
      root.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.s / 4})`;
    };

    this.setLive = (name) => {
      live = name === 'start' && !measuring;
      shop.reset(rt.stackIds());
      Object.assign(run, { bits: 0, xp: 0, level: 0 });
      this.chests = 0;
      view.clearSelection();
      refresh();
    };
    this.isLive = () => live;

    ctx.api = Object.assign(ctx.api || {}, {
      openShop: (source) => actions.open(source),
      giveBits: (n) => { run.bits += n; events.log('give-bits', { n }); },
      giveBlock: (id) => { if (shop.storage.length < 5) { shop.storage.push({ id, paid: 20 }); shop.version++; refresh(); } },
      shopState: () => ({ phase: shop.phase, lines: shop.ids(), storage: shop.storage.map((b) => b.id), bits: run.bits, level: run.level }),
    });
  },

  onCamera(ctx, name) { this.setLive(name); },

  update(ctx) {
    const { input, run, events, player } = ctx;
    if (player.dead) {
      this.dead();
      if (input.justPressed('Enter') && !ctx.capture) location.reload();
      return;
    }
    if (input.justPressed('Tab')) { this.actions.openStack(); return; }
    if (this.isLive()) {
      let ups = 0;
      while (run.xp >= xpNeed(run.level + 1)) {
        run.xp -= xpNeed(run.level + 1);
        run.level++;
        ups++;
        events.log('level-up', { level: run.level, t: +ctx.enemies.t.toFixed(1) });
      }
      for (let i = 0; i < ups; i++) this.actions.open('levelup');
      while (this.chests > 0) { this.chests--; this.actions.open('chest'); }
    }
    this.refresh();
  },

  /* 상점·스택 화면이 열려 있는 동안(게임은 멈춤) */
  updatePaused(ctx) {
    const { input } = ctx;
    const shop = this.shop, a = this.actions;
    const digit = [1, 2, 3].findIndex((n) => input.justPressed(`Digit${n}`));
    if (digit >= 0) {
      if (shop.phase === 'category') a.pickCategory(digit);
      else if (shop.phase === 'offer') a.buy(digit);
    }
    if (input.justPressed('KeyR')) a.reroll();
    if (input.justPressed('Space') && shop.phase !== 'stack') a.close();
    else if ((input.justPressed('Tab') || input.justPressed('Escape')) && shop.phase === 'stack') a.close();
  },

  beforeRender() { this.place(); this.drawStat(); },
};
