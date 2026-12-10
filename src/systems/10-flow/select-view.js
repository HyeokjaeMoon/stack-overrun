/* 캐릭터 선택창의 카드. 그림은 게임 속 스프라이트를 작은 캔버스에 찍는다. */
import { CHARACTERS, SLOTS } from '../../rules/characters.js';
import { robotSprites } from '../03-player/sprites.js';

const images = new Map();
function picture(name) {
  if (images.has(name)) return images.get(name);
  const s = robotSprites().find((x) => x.name === name);
  const cv = document.createElement('canvas');
  cv.width = s.rows[0].length; cv.height = s.rows.length;
  const g = cv.getContext('2d');
  s.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (s.key[ch]) { g.fillStyle = s.key[ch]; g.fillRect(x, y, 1, 1); } }));
  const out = { url: cv.toDataURL(), w: cv.width, h: cv.height };
  images.set(name, out);
  return out;
}

export function characterCards(selected) {
  return Array.from({ length: SLOTS }, (_, i) => {
    const c = CHARACTERS[i];
    if (!c) return '<div class="char locked"><div class="pic">?</div><b>???</b><span>준비 중</span></div>';
    const p = picture(c.sprite);
    return `<div class="char${c.id === selected ? ' on' : ''}" data-flow="pick" data-char="${c.id}"><div class="pic"><img alt="" src="${p.url}" style="width:${p.w * 16}px;height:${p.h * 16}px"></div><b>${c.name}</b><span>${c.desc}</span></div>`;
  }).join('');
}
