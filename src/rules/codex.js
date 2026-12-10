/* 버그 도감: 판에서 한 번이라도 잡은 버그와 잡은 수를 브라우저에 저장한다. 컬렉션 화면의 '버그' 칸이 쓴다.
 * 저장이 막혀 있어도 게임은 계속된다. */
export const CODEX_KEY = 'stack-overrun.bugs.v1';

export const CODEX = [
  { kind: 'ant',       desc: '약하지만 끝없이 줄지어 몰려옵니다' },
  { kind: 'fly',       desc: '잡으려 하면 달라집니다. 지그재그로 날며 장판과 지뢰를 피합니다' },
  { kind: 'beetle',    desc: '박아 넣은 값처럼 단단해 약한 공격은 잘 안 들어갑니다' },
  { kind: 'wasp',      desc: '멀리서 맴돌다 침을 주입합니다' },
  { kind: 'centipede', desc: '길게 얽힌 코드. 마디마다 체력이 있어 하나씩 끊어야 합니다' },
  { kind: 'flea',      desc: '가까이 오면 웅크렸다가 한 칸 더 뛰어듭니다' },
  { kind: 'mite',      desc: '죽으면 자식 셋으로 불어납니다' },
  { kind: 'mantis',    desc: '빨간 점선으로 가리킨 곳을 향해 돌진합니다' },
  { kind: 'bomber',    desc: '가까이 오면 모든 것을 터뜨립니다. 터지기 전에 잡으세요' },
  { kind: 'roller',    desc: '스스로를 잠그고 굴러옵니다. 잠긴 동안은 더 단단합니다' },
  { kind: 'queen',     desc: '30분에 나타나는 거대 버그. 새고 새서 새끼를 낳습니다' },
];
/* 새끼 진드기는 분열 진드기로 센다 */
export const codexKind = (kind) => (kind === 'mitelet' ? 'mite' : kind);
const KNOWN = new Set(CODEX.map((c) => c.kind));

export function readCodex() {
  try {
    const o = JSON.parse(localStorage.getItem(CODEX_KEY) || '{}');
    return new Map(Object.entries(o).filter(([k, n]) => KNOWN.has(k) && Number.isFinite(n) && n > 0));
  } catch { return new Map(); }
}

export function writeCodex(map) {
  try { localStorage.setItem(CODEX_KEY, JSON.stringify(Object.fromEntries(map))); } catch { /* 저장이 막혀도 게임은 계속 */ }
}
