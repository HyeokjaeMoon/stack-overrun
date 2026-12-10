/* 고정 카메라용 장면(스크린샷·성능 측정). 실제 게임 진행에는 쓰지 않는다.
 *  memory: 다섯 종류를 떨어뜨려 놓은 도감 장면   core: 섞여 몰려오는 중간 규모
 *  horde : 최대 수(350마리) + 정예                         sector: 여왕 버그와 왕지네 */
import { MAX_BUGS } from '../../rules/enemies.js';

export function scenario(world, name, p, rng) {
  const at = (kind, dx, dy, opts = {}) => {
    const e = world.spawn(kind, p.x + dx, p.y + dy, { quiet: true, ...opts });
    if (e) e.dir = (Math.round(Math.atan2(-dy, -dx) / (Math.PI / 4)) + 8) % 8;
    return e;
  };
  // 말벌이 장면마다 곧 예비 동작에 들어가게 한다
  const ready = (e, wait) => { if (e) e.stateT = 200 - wait; return e; };

  if (name === 'memory') {
    for (let i = 0; i < 5; i++) at('ant', -170 + i * 14, -62 + i * 5);
    for (let i = 0; i < 3; i++) at('beetle', 120 + i * 26, -75 + (i % 2) * 20);
    for (let i = 0; i < 4; i++) at('fly', -140 + (i % 2) * 20, 55 + Math.floor(i / 2) * 18);
    ready(at('wasp', 105, 45), 60);
    ready(at('wasp', -70, -95), 130);
    at('centipede', 170, 85);
    at('ant', 40, -90, { elite: true });
  } else if (name === 'newbugs') {
    for (let i = 0; i < 4; i++) at('flea', -180 + i * 24, -80 + (i % 2) * 14);
    for (let i = 0; i < 3; i++) at('mite', -60 + i * 28, -95);
    for (let i = 0; i < 3; i++) at('mitelet', -50 + i * 16, -66);
    for (let i = 0; i < 3; i++) at('mantis', 90 + i * 34, -80);
    for (let i = 0; i < 3; i++) at('bomber', -170 + i * 28, 70);
    for (let i = 0; i < 3; i++) at('roller', 60 + i * 30, 75);
    const ball = at('roller', 170, 40); if (ball) { ball.state = 'roll'; ball.stateT = 10; }
    at('ant', -110, 5); at('beetle', 115, 0); at('fly', -70, 100); at('wasp', 20, 100);
  } else if (name === 'core') {
    world.t = 420;
    const kinds = ['ant', 'ant', 'ant', 'beetle', 'fly', 'ant'];
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39996, d = 80 + rng.range(0, 90);
      at(kinds[i % kinds.length], Math.cos(a) * d * 1.45, Math.sin(a) * d * 0.8);
    }
    for (let i = 0; i < 4; i++) ready(at('wasp', Math.cos(i * 1.7 + 0.4) * 150, Math.sin(i * 1.7 + 0.4) * 80), 20 + i * 40);
    at('centipede', -190, -40);
    at('beetle', 95, 60, { elite: true });
  } else if (name === 'horde') {
    world.t = 660;
    at('centipede', -200, 70);
    at('centipede', 190, -80);
    at('beetle', -110, -50, { elite: true });
    at('ant', 130, 55, { elite: true });
    at('wasp', 60, -85, { elite: true });
    let i = 0;
    while (world.list.length < MAX_BUGS && i < 2000) {
      i++;
      const r = rng.next();
      const kind = r < 0.5 ? 'ant' : r < 0.72 ? 'beetle' : r < 0.9 ? 'fly' : 'wasp';
      const x = rng.range(-250, 250), y = rng.range(-145, 145);
      if (Math.hypot(x, y) < 34) continue;
      const e = at(kind, x, y);
      if (e && kind === 'wasp') e.stateT = Math.floor(rng.range(0, 190));
    }
  } else if (name === 'sector') {
    world.t = 850;
    world.queenSpawned = true;
    at('queen', 120, -45);
    at('centipede', -150, -60);
    at('centipede', -90, 95, { elite: true });
    for (let k = 0; k < 24; k++) at('ant', 60 + rng.range(-40, 90), 20 + rng.range(-10, 80));
    for (let k = 0; k < 8; k++) at('fly', -120 + rng.range(-40, 40), 20 + rng.range(-30, 30));
  }
}
