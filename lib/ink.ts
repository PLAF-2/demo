// 밴드마다 두 가지 잉크를 배정한다. 사이트의 색은 전부 밴드에게서 나온다.
export type Ink = { a: string; b: string };

// a: 밤하늘처럼 깊은 색, b: 무대 조명처럼 밝은 파스텔. 사진은 어두운 곳이 a, 밝은 곳이 b가 된다.
export const INKS: Ink[] = [
  { a: "#2A2F7A", b: "#B9C6FF" }, // 페리윙클
  { a: "#5E2763", b: "#F6B8E4" }, // 로즈
  { a: "#3E2A82", b: "#D8C8FF" }, // 라벤더
  { a: "#6B2742", b: "#FFC0BC" }, // 노을
  { a: "#16305E", b: "#A4E6FF" }, // 새벽 하늘
  { a: "#274A55", b: "#BDEDE2" }, // 안개
  { a: "#264F33", b: "#D2F6A8" }, // 오로라
];
export const inkOf = (n: number): Ink => INKS[((n % INKS.length) + INKS.length) % INKS.length];

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), h | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
}

/** 사진이 없을 때 쓰는 2도 인쇄 포스터 그림. 같은 이름이면 늘 같은 그림이 나온다. */
export function artSvg(seed: string, ink: Ink, w = 600, h = 600) {
  const r = rng(seed);
  const kind = Math.floor(r() * 4);
  const S = Math.max(w, h);
  const shapes: string[] = [];
  const m = `style="mix-blend-mode:screen" opacity=".85"`;
  const cx = w * (0.25 + r() * 0.5), cy = h * (0.3 + r() * 0.4);

  if (kind === 0) {
    // 스피커: 동심원 둘이 어긋나 겹친다
    for (let i = 9; i > 0; i--)
      shapes.push(`<circle cx="${cx}" cy="${cy}" r="${(S * i) / 13}" fill="none" stroke="${ink.b}" stroke-opacity=".55" stroke-width="${S / 30}"/>`);
    shapes.push(`<circle cx="${cx + S * 0.2}" cy="${cy + S * 0.14}" r="${S * 0.3}" fill="${ink.b}" ${m}/>`);
  } else if (kind === 1) {
    // 망점
    const step = S / 15;
    for (let y = step / 2; y < h + step; y += step)
      for (let x = step / 2; x < w + step; x += step) {
        const d = Math.hypot(x - cx, y - cy) / S;
        shapes.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(step * 0.08, step * (0.6 - d * 0.75)).toFixed(1)}" fill="${ink.b}" fill-opacity=".6"/>`);
      }
    shapes.push(`<rect x="0" y="${h * (0.45 + r() * 0.2)}" width="${w}" height="${h * 0.24}" fill="#ffffff" opacity=".22" style="mix-blend-mode:screen"/>`);
  } else if (kind === 2) {
    // 파형
    const n = 22, bw = w / n;
    for (let i = 0; i < n; i++) {
      const bh = h * (0.15 + 0.7 * Math.abs(Math.sin(i * 0.5 + r() * 1.1)));
      shapes.push(`<rect x="${(i * bw + bw * 0.16).toFixed(1)}" y="${((h - bh) / 2).toFixed(1)}" width="${(bw * 0.68).toFixed(1)}" height="${bh.toFixed(1)}" fill="${ink.b}" fill-opacity=".55"/>`);
    }
    shapes.push(`<circle cx="${cx}" cy="${cy}" r="${S * 0.27}" fill="${ink.b}" ${m}/>`);
  } else {
    // 조명
    for (let i = 0; i < 5; i++) {
      const x = w * (0.08 + i * 0.21), t = x + (r() - 0.5) * w * 0.8, half = w * (0.07 + r() * 0.07);
      shapes.push(`<polygon points="${x - 4},0 ${x + 4},0 ${t + half},${h} ${t - half},${h}" fill="${i % 2 ? ink.b : "#ffffff"}" ${m}/>`);
    }
    shapes.push(`<rect x="0" y="${h * 0.86}" width="${w}" height="${h * 0.14}" fill="#0E0B24"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><rect width="${w}" height="${h}" fill="${ink.a}"/>${shapes.join("")}</svg>`;
}
export const artUrl = (seed: string, ink: Ink, w = 600, h = 600) =>
  `data:image/svg+xml;base64,${btoa(artSvg(seed, ink, w, h))}`;
