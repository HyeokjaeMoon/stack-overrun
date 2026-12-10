/* 고를 수 있는 캐릭터. 새 캐릭터는 여기에 한 항목을 더하면 선택창에 나온다
 * (sprite 는 03-player/sprites.js 의 그림 이름). 아직 능력 차이는 없다. */
export const CHARACTERS = [
  { id: 'bot', name: '디버그 봇', desc: '버그를 잡고 블록을 사서 코드를 짭니다', sprite: 'bot-s-0' },
];
export const SLOTS = 3; // 선택창의 칸 수. 남는 칸은 잠긴 칸

const KEY = 'stack-overrun.character.v1';
export function readCharacter() {
  let id = null;
  try { id = localStorage.getItem(KEY); } catch { /* 저장이 막혀도 게임은 계속 */ }
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
export function saveCharacter(id) {
  try { localStorage.setItem(KEY, id); } catch { /* 저장이 막혀도 게임은 계속 */ }
}
