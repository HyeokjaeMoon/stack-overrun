/* 6번 시스템: 블록 상점, 보관함, 조립판(블록을 놓고 선으로 잇는 화면).
 * 처치하면 비트와 데이터 조각이 쌓이고, 레벨업하면 게임이 멈추고 상점이 뜬다. Tab 은 조립판.
 * (비트·조각의 양, 상자, 난이도 맞추기는 7번 시스템 몫이다. 여기서는 처치하면 바로 들어온다.)
 * 자동 상점은 start 카메라(실제 게임)에서만 열린다. 다른 고정 카메라와 성능 측정(?sync=1)은 장면 확인용이다. */
import { createShop, xpNeed } from '../../rules/shop.js';
import { KINDS } from '../../rules/enemies.js';
import { statBonus, STAT_BY_ID } from '../../rules/stats.js';
import { SPEED, MAX_HP } from '../03-player/index.js';
import { loadFont } from '../../fonts/font.js';
import { CSS } from './style.js';
import { createView } from './view.js';
import { boardBackground, boardTraces, icon } from './art.js';
import { PAL } from '../01-pixel-render/palette.js';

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
      onStack: (lines) => rt.setStack(lines),
      onStat: (id) => {
        applyStats();
        if (id === 'hp') player.heal(STAT_BY_ID.hp.step);
      },
    });
    this.shop = shop;
    ctx.shop = shop;
    const applyStats = () => {
      player.speed = SPEED * (1 + statBonus(run, 'speed'));
      player.maxHp = MAX_HP + statBonus(run, 'hp');
      player.armor = statBonus(run, 'armor');
      player.hp = Math.min(player.hp, player.maxHp);
    };

    const style = document.createElement('style');
    style.textContent = `${CSS}\n#ui .modal { background-image: ${boardBackground()}; }
#ui .board { background-image: ${boardTraces()}, linear-gradient(90deg, transparent 44px, #14271c 44px), linear-gradient(transparent 44px, #14271c 44px); background-size: 4400px 2400px, 48px 48px, 48px 48px; background-position: 0 0; background-repeat: no-repeat, repeat, repeat; }`;
    const root = document.createElement('div');
    root.id = 'ui';
    document.head.append(style);
    document.body.append(root);

    let seen = -1;
    const refresh = () => {
      ctx.paused = !!shop.phase;
      if (shop.version !== seen) { seen = shop.version; view.render(); }
      view.renderMini(rt.stackLines());
    };
    const act = (fn, name) => (...a) => { if (name) ctx.flowRecord?.(name, a); fn(...a); refresh(); };
    const actions = {
      pickCategory: act((i) => shop.pickCategory(i), 'pickCategory'),
      buy: act((i) => shop.buy(i), 'buy'),
      reroll: act(() => shop.reroll(), 'reroll'),
      close: act(() => { view.clearSelection(); shop.close(); }, 'close'),
      edit: act((op) => shop.apply(op), 'edit'),
      openStack: act(() => { shop.sync(rt.stackLines()); view.clearSelection(); shop.openStack(); }, 'openStack'),
      give: act((id) => { if (!shop.give(id, 0)) { shop.message = 'storage-full'; events.log('buy-rejected', { block: id, reason: 'storage-full' }); shop.version++; } else events.log('sandbox-give', { block: id }); }),
      open: act((source) => { shop.sync(rt.stackLines()); view.clearSelection(); shop.open(source); }),
    };
    const view = createView({ root, shop, run, events, actions });
    this.actions = actions;
    ctx.shopActions = actions;
    this.refresh = refresh;

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'WASD 이동 · 공격은 자동 · 버그를 잡으면 블록을 삽니다 · Tab 조립판';
    root.append(hint);

    // 처치 → 비트와 데이터 조각
    ctx.enemies.onKill((e) => {
      const k = KINDS[e.kind];
      run.bits += k.bits * (e.elite ? 5 : 1) * (1 + statBonus(run, 'bits'));
      run.xp += k.xp * (e.elite ? 3 : 1) * (1 + statBonus(run, 'xp'));
      if (e.elite) this.chests = (this.chests || 0) + 1;
      rt.signal('pickup');
    });

    // 새 버그가 처음 나오면 위쪽에 잠깐 알린다
    ctx.enemies.onNewKind((n) => {
      root.querySelector('.newbug')?.remove();
      const el = document.createElement('div');
      el.className = 'newbug';
      for (const [tag, text] of [['small', '새 버그 등장'], ['b', KINDS[n.kind].name], ['span', n.tip]]) {
        const part = document.createElement(tag);
        part.textContent = text;
        el.append(part);
      }
      el.addEventListener('animationend', () => el.remove());
      root.append(el);
    });

    // 지네 마디를 부수면 조금씩 받는다
    ctx.enemies.onSegment(() => { run.bits += 1 + statBonus(run, 'bits'); run.xp += 1 + statBonus(run, 'xp'); });

    // 오른쪽 위: 비트, 레벨, 데이터 조각 막대
    const stat = document.createElement('div');
    stat.className = 'stat';
    stat.innerHTML = '<div class="bits"><span></span></div><div class="lv"><span></span><i><b></b></i></div>';
    stat.querySelector('.bits').prepend(icon('coin', 36, PAL.gold));
    root.append(stat);
    const [bitsEl, lvEl, barEl] = ['.bits > span:last-child', '.lv span', '.lv b'].map((q) => stat.querySelector(q));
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
      root.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.s * gfx.W / 3840})`;
    };

    this.setLive = (name) => {
      live = name === 'start' && !measuring;
      shop.reset(rt.stackLines());
      applyStats();
      player.hp = player.maxHp;
      Object.assign(run, { bits: 0, xp: 0, level: 0 });
      this.chests = 0;
      view.clearSelection();
      refresh();
    };
    this.isLive = () => live;

    ctx.api = Object.assign(ctx.api || {}, {
      openShop: (source) => actions.open(source),
      refreshShop: () => { shop.version++; refresh(); },
      tutorialNodes: () => shop.nodes.map((n) => ({ key: n.key, id: n.id })), // 검사용
      sandbox: (on) => { shop.sandbox = !!on; refresh(); }, // 시뮬레이션: 블록 창고를 연다
      giveXp: (n) => { run.xp += n; }, // 검사용: 경험치를 줘서 레벨업을 일으킨다
      giveBits: (n) => { run.bits += n; events.log('give-bits', { n }); },
      giveBlock: (id) => { shop.give(id); refresh(); },
      shopState: () => ({ phase: shop.phase, lines: shop.ids(), storage: shop.loose().map((b) => b.id), bits: run.bits, level: run.level }),
    });
  },

  onCamera(ctx, name) { this.setLive(name); },

  update(ctx) {
    const { input, run, events, player } = ctx;
    if (player.dead) {
      return; // 쓰러진 뒤의 화면은 10번 시스템(결과 화면)이 맡는다
    }
    if (input.justPressed('Tab')) { this.actions.openStack(); return; }
    // 시뮬레이션(블록 창고)에서는 상점이 뜨지 않는다
    if (this.shop.sandbox || this.shop.script) { run.xp = 0; this.chests = 0; }
    else if (this.isLive()) {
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
    if (!shop.phase) return; // 메인 화면·결과 화면 등 상점이 아닐 때는 상점 키를 받지 않는다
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
