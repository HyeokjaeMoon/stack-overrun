/* 내 공격의 그림. 동작 계열마다 색 5가지(노랑 탄, 하늘 번개, 빨강 폭발·주변, 초록 장판, 하양 빔·소환).
 * 적의 독침(가늘고 긴 흰·빨강 막대)과 헷갈리지 않게 내 탄은 둥글고 검은 테두리를 두른다. */
import { PAL, rgb } from '../01-pixel-render/palette.js';

export const COLORS = {
  yellow: PAL.yellow, sky: PAL.sky, red: PAL.red, green: PAL.green, white: PAL.white,
};
export const TINT = Object.fromEntries(Object.entries(COLORS).map(([k, hex]) => [k, [...rgb(hex).map((v) => v / 255), 1]]));

export function attackSprites() {
  const list = [];
  const add = (name, rows, key) => list.push({ name, rows, key });
  add('d1', ['x'], { x: PAL.white });
  add('d2', ['xx', 'xx'], { x: PAL.white });
  add('d3', ['.x.', 'xxx', '.x.'], { x: PAL.white });
  add('o4', ['oooo', 'oooo', 'oooo', 'oooo'], { o: PAL.ink });
  add('o5', ['.ooo.', 'ooooo', 'ooooo', 'ooooo', '.ooo.'], { o: PAL.ink });
  for (const [col, hex] of Object.entries(COLORS)) {
    const key = { o: PAL.ink, c: hex, w: PAL.white };
    add(`shot-${col}`, ['..ooo..', '.occco.', 'ocwwcco', 'ocwwcco', 'occccco', '.occco.', '..ooo..'], key);
    add(`mini-${col}`, ['.ooo.', 'ocwco', 'owwco', 'occco', '.ooo.'], key);
    add(`big-${col}`, ['ooooooooo', 'occcccccO', 'ocwwccccO', 'ocwccccco', 'occcocccO', 'occoooccO', 'occcocccO', 'occccccco', 'ooooooooo'].map((r) => r.replace(/O/g, 'o')), key);
    add(`blade-${col}-0`, ['...o...', '..oco..', '.occco.', 'occwcco', '.occco.', '..oco..', '...o...'], key);
    add(`blade-${col}-1`, ['oo...oo', 'oco.oco', '.occco.', '..cwc..', '.occco.', 'oco.oco', 'oo...oo'], key);
  }
  // 장판 안의 무늬: 불씨(불꽃), 산성(거품), 감속(서리 십자)
  add('ember-0', ['..g..', '.gg..', '.gwg.', 'gwwg.', '.gg..'], { g: PAL.green, w: PAL.white });
  add('ember-1', ['...g.', '..gg.', '.gwg.', '.gwwg', '..gg.'], { g: PAL.green, w: PAL.white });
  add('bubble-0', ['.gg.', 'gw.g', 'g..g', '.gg.'], { g: PAL.green, w: PAL.white });
  add('bubble-1', ['.g.g.', '.....', 'g...g', '.....', '.g.g.'], { g: PAL.green });
  add('frost', ['g.g.g', '.ggg.', 'ggwgg', '.ggg.', 'g.g.g'], { g: '#9affc8', w: PAL.white });
  add('saw-0', ['.....ooo.....', '.o..owwwo..o.', 'owooggggg oowo'.slice(0, 13), '.owggggggggo.', '.oggggoggggo.', 'owggoooooggwo', 'owgggooogggwo', 'owggoooooggwo', '.oggggoggggo.', '.owggggggwwo.', 'owoogggggoowo', '.o..owwwo..o.', '.....ooo.....'], { o: PAL.ink, w: PAL.white, g: PAL.green });
  add('saw-1', ['..oo.....oo..', '.owwo...owwo.', 'owggooooggwo.', 'owggggggggwo.', '.oggggoggggo.', '..ggoooooggo.', '..gggooogggo.', '..ggoooooggo.', '.oggggoggggo.', 'owggggggggwo.', 'owggooooggwo.', '.owwo...owwo.', '..oo.....oo..'], { o: PAL.ink, w: PAL.white, g: PAL.green });
  add('orb', ['..ooooo..', '.ogggggo.', 'oggwwgggo', 'ogwwggggo', 'ogggggggo', 'ogggggGgo', 'oggggGGgo', '.ogggggo.', '..ooooo..'], { o: PAL.ink, w: PAL.white, g: PAL.green, G: PAL.greenDk });
  add('void', ['ooo', 'ooo', 'ooo'], { o: PAL.ink });
  add('mine-0', ['....o.o....', '...oyyyo...', '.ooorrrooo.', 'orrrrrrrrro', 'orrorrrorro', 'oorrrwrrroo', 'orrorrrorro', 'orrrrrrrrro', '.ooorrrooo.', '...ooooo...'], { o: PAL.ink, r: PAL.redDk, w: PAL.white, y: PAL.yellow });
  add('mine-1', ['....o.o....', '...oyyyo...', '.ooorrrooo.', 'orrrrrrrrro', 'orrowwworro', 'oorrwwwrroo', 'orrowwworro', 'orrrrrrrrro', '.ooorrrooo.', '...ooooo...'], { o: PAL.ink, r: '#ff6a2e', w: PAL.white, y: PAL.yellow });
  add('turret', ['.....ooo.....', '.....owo.....', '.....owo.....', '...ooowooo...', '..osssssss o.'.replace(' ', ''), '.osssvvvssso.', '.ossvvwvvsso.', '.osssvvvssso.', '..odddddddo..', '..osssssdso..', '.oddoooooddo.', 'oddo.....oddo', 'ooo.......ooo'], { o: PAL.ink, w: PAL.white, s: PAL.steel, d: PAL.steelDk, v: PAL.visor });
  add('drone-0', ['ss.....ss', '.o.....o.', '.ooooooo.', 'ossvvvsso', '.osssssο.'.replace('ο', 'o'), '..ooooo..'], { o: PAL.ink, s: PAL.steel, v: PAL.visor });
  add('drone-1', ['.s.....s.', '.o.....o.', '.ooooooo.', 'ossvvvsso', '.ossssso.', '..ooooo..'], { o: PAL.ink, s: PAL.steel, v: PAL.visor });
  add('bomb', ['....ww.', '...o...', '.ooooo.', 'okkkkko', 'okwkkko', 'okkkkko', '.ooooo.'], { o: PAL.ink, k: PAL.greyDk, w: '#ff6a2e' });
  return list;
}
