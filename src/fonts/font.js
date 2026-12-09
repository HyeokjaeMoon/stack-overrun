/* 글꼴: Mona S (https://github.com/MonadABXY/mona-font, 2026.10.09, SIL OFL 1.1 — 같은 폴더의 OFL.txt).
 * 사람이 지정한 글꼴이라 '외장 에셋 0' 규칙의 하나뿐인 예외다.
 * 12px 픽셀 글꼴이므로 12의 정수배 크기로만 쓴다. */
export const FONT = 'MonaS12';

export async function loadFont() {
  const files = [['400', './MonaS12TextKR.woff2'], ['700', './MonaS12TextKR-Bold.woff2']];
  try {
    await Promise.all(files.map(async ([weight, file]) => {
      const face = new FontFace(FONT, `url("${new URL(file, import.meta.url).href}")`, { weight });
      document.fonts.add(await face.load());
    }));
  } catch (err) {
    // 글꼴이 없어도 게임은 시스템 글꼴로 계속한다
    console.warn('글꼴을 불러오지 못했습니다', err);
  }
}
