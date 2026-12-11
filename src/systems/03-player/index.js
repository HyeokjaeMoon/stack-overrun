/* 3번 시스템: 플레이어 로봇과 이동.
 * - 초당 50픽셀, 가속 없음(누른 틱에 움직이고 뗀 틱에 멈춘다). 대각선도 같은 속력.
 * - 8방향 그림, 걷기 4장(걸은 거리 5px 마다 한 장) + 멈춤 착지 1장.
 * - 출발하는 몇 틱은 몸이 진행 방향으로 1px 기운다(이동 자체는 늦추지 않는다).
 * - 맞으면 0.5초 동안 다시 맞지 않음(쿨타임). 알아보게: 깜빡임·화면 흔들림·붉은 테두리·큰 피해 숫자를 1초 가까이 보인다.
 * - 충돌 원(BODY_R)은 몸 가운데(y + BODY_DY). 모든 버그와 겹치지 않는다. 독침 판정은 더 작은 원(RADIUS).
 * 다른 시스템은 ctx.player 를 쓴다. 위치는 발밑이 아니라 몸 가운데(충돌 원의 중심)다. */
import { statBonus } from '../../rules/stats.js';
import { robotSprites, DIRS, FACE } from './sprites.js';
import { drawHpBar } from './hpbar.js';
import { drawHurt, HURT_TICKS } from './hurt.js';

export const SPEED = 50;
export const MAX_HP = 100;
export const INVULN_TICKS = 30;
export const RADIUS = 6;
export const BODY_R = 12;
export const BODY_DY = -3;
const STEP_PX = 5;
const SETTLE_TICKS = 6; // 멈춘 직후 착지 자세 시간
const LEAN_TICKS = 5;
const SHAKE = [4, 4, -3, -3, 2, 2, -1, -1]; // 피격 화면 흔들림(px). 2틱씩 머물러 떨림 방향이 보인다
// 피격 파편: [각도, 속도]. 대칭 고리는 획득 반짝임처럼 보여 한쪽으로 치우치게 튄다
const SHARDS = [[-2.7, 2.9], [-1.9, 2], [-0.4, 3.2], [0.5, 2.2], [2.4, 2.6]];
const FLASH_TICKS = 42; // 깜빡임이 보이는 시간(무적 30틱보다 길게)

export default {
  name: '03-player',

  init(ctx) {
    const { gfx, events } = ctx;
    const atlas = gfx.buildAtlas(robotSprites(), 512);
    const shadow = gfx.layer(atlas, 24, { layer: 1, name: 'player-shadow' });
    const body = gfx.layer(atlas, 12, { layer: 3, name: 'player' });

    const p = {
      x: 0, y: 0, r: RADIUS, bodyR: BODY_R, bodyDy: BODY_DY, hp: MAX_HP, maxHp: MAX_HP, speed: SPEED,
      dir: 's', moving: false, walk: 0, invuln: 0, hitAt: -999, dead: false,
      vx: 0, vy: 0, stopAt: -999, startAt: -999, lostFrom: MAX_HP,
      /* 피해를 준다. 무적 중이면 false. */
      damage(amount, source = 'unknown') {
        if (p.invuln > 0 || p.dead || amount <= 0) return false;
        amount = Math.max(1, amount - (p.armor || 0)); // '방어력' 스탯
        // 보호막(코드 블록)이 먼저 막는다
        if (p.absorb) amount = p.absorb(amount);
        p.lostFrom = p.hp;
        p.hp = Math.max(p.god ? 1 : 0, p.hp - amount);
        p.invuln = INVULN_TICKS;
        p.hitAt = ctx.time.frame;
        p.lastHit = amount;
        events.log('player-hit', { amount, source, hp: p.hp });
        if (p.hp <= 0) { p.dead = true; events.log('player-dead', { source }); }
        return true;
      },
      heal(amount) { if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + amount); },
      /* 새 판 또는 고정 카메라: 위치와 상태를 되돌린다 */
      reset(x = 0, y = 0) {
        Object.assign(p, { x, y, hp: p.maxHp, dir: 's', moving: false, walk: 0, invuln: 0, hitAt: -999, dead: false, god: false, vx: 0, vy: 0, stopAt: -999, startAt: -999, lostFrom: p.maxHp });
        gfx.followTarget = cameraTarget;
        gfx.markHud();
      },
    };
    // 카메라가 따라가는 점: 평소엔 로봇, 맞은 직후에는 몇 픽셀 흔들린다
    const shake = () => { const i = ctx.time.frame - p.hitAt - 1; return i >= 0 && i < SHAKE.length ? SHAKE[i] : 0; };
    const cameraTarget = { get x() { return p.x + shake() + (ctx.fxShake ? ctx.fxShake.x : 0); }, get y() { return p.y; } };
    ctx.player = p;
    gfx.followTarget = cameraTarget;
    if (gfx.calib) gfx.calib.visible = false; // 임시 보정 그림은 여기서 끝낸다

    this.p = p;

    gfx.onPlace(() => {
      const f = ctx.time.frame;
      shadow.begin();
      shadow.push('bot-shadow', p.x, p.y + 8);
      shadow.end();

      const [face, flip] = FACE[p.dir];
      const pose = p.moving ? 1 + (Math.floor(p.walk / STEP_PX) % 4) : f - p.stopAt <= SETTLE_TICKS ? 5 : 0;
      // 깜빡임: 맞은 직후 10틱은 흰색, 그다음 6틱마다 붉은색과 흰색을 번갈아(청록 테두리가 남아 붉은 버그와 구별된다)
      let look = '';
      const hitAge = f - p.hitAt;
      if (hitAge >= 0 && hitAge < FLASH_TICKS) {
        if (hitAge <= 10) look = '-w';
        else look = Math.floor((hitAge - 11) / 6) % 2 === 0 ? '-r' : '-w';
      }
      body.begin();
      const lean = p.moving && f - p.startAt <= LEAN_TICKS ? { x: Math.sign(Math.round(p.vx * 10)), y: Math.sign(Math.round(p.vy * 10)) } : { x: 0, y: 0 };
      body.push(`bot-${face}-${pose}-halo`, p.x + lean.x, p.y - 2 + lean.y, { flip, z: -0.05 });
      body.push(`bot-${face}-${pose}${look}`, p.x + lean.x, p.y - 2 + lean.y, { flip });
      // 피격 파편: 붉은 조각이 흩어지며 아래로 떨어진다
      const since = f - p.hitAt;
      if (since >= 0 && since < 18) {
        for (const [a, v] of SHARDS) {
          const d = 9 + since * v;
          body.push('shard', p.x + Math.cos(a) * d, p.y - 4 + Math.sin(a) * d + since * since * 0.08, { z: 1 });
        }
      }
      body.end();
    });

    // 붉은 테두리와 큰 피해 숫자
    const age = () => ctx.time.frame - p.hitAt;
    gfx.onWorldHud((h) => {
      const s = gfx.worldToScreen(p.x, p.y);
      drawHurt(h, gfx, age(), p.lastHit, s.x, s.y);
    }, () => (age() < HURT_TICKS ? `hurt${ctx.time.frame}` : ''));

    // 체력바: 로봇 발밑에 항상 보인다. 방금 깎인 칸은 흰색으로 잠깐 남는다.
    const recent = () => age() < 45;
    gfx.onWorldHud((h) => {
      const s = gfx.worldToScreen(p.x, p.y);
      drawHpBar(h, s.x, s.y + 16, p.hp / p.maxHp, recent() ? p.lostFrom / p.maxHp : null);
    }, () => { const s = gfx.worldToScreen(p.x, p.y); return `hp${p.hp},${recent()},${s.x},${s.y}`; });
  },

  onCamera(ctx, name) {
    const c = ctx.config.cameras.find((k) => k.name === name);
    if (c) ctx.player.reset(c.look[0], c.look[2]);
  },

  update(ctx, dt) {
    const p = this.p, i = ctx.input;
    if (p.invuln > 0) p.invuln--;
    if (!p.dead && p.hp < p.maxHp) p.heal(statBonus(ctx.run, 'regen') * dt); // '회복량' 스탯

    // 캡처 전용 시험 키: 비평 입력 재생에서 피격을 확인한다
    if (ctx.capture && i.justPressed('KeyH')) p.damage(10, 'test');

    let dx = 0, dy = 0;
    if (!p.dead) {
      // Pad* 는 마우스 이동이 만드는 가상 키(10-flow)
      if (i.down('KeyW') || i.down('ArrowUp') || i.down('PadUp')) dy -= 1;
      if (i.down('KeyS') || i.down('ArrowDown') || i.down('PadDown')) dy += 1;
      if (i.down('KeyA') || i.down('ArrowLeft') || i.down('PadLeft')) dx -= 1;
      if (i.down('KeyD') || i.down('ArrowRight') || i.down('PadRight')) dx += 1;
      dx = Math.sign(dx); dy = Math.sign(dy);
    }
    const moving = !!(dx || dy);
    if (moving) {
      const dir = DIRS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
      // 방향이 바뀌는 틱에 위치를 정수로 맞춘다. 대각선에서 가로·세로 픽셀이 같은 틱에 넘어가 떨리지 않는다.
      if (dir !== p.dir || !p.moving) { p.x = Math.round(p.x); p.y = Math.round(p.y); }
      const k = (p.speed * dt) / Math.hypot(dx, dy);
      p.vx = dx * k; p.vy = dy * k;
      p.x += p.vx; p.y += p.vy;
      if (!p.moving) { p.walk = 0; p.startAt = ctx.time.frame; ctx.events.log('walk-start', { dir }); }
      else if (dir !== p.dir) ctx.events.log('turn', { dir });
      p.dir = dir;
      p.walk += p.speed * dt;
    } else {
      if (p.moving) {
        ctx.events.log('walk-stop', { x: Math.round(p.x), y: Math.round(p.y) });
        p.stopAt = ctx.time.frame;
      }
      p.vx = p.vy = 0;
    }
    p.moving = moving;
  },
};
