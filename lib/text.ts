// 밴드·행사 이름 비교: 한글과 영문 표기가 달라도 같은 이름을 찾아낸다. (스펙 F1-1, F1-2)

const CHO = ["g","kk","n","d","tt","l","m","b","pp","s","ss","","j","jj","ch","k","t","p","h"];
const JUNG = ["a","ae","ya","yae","eo","e","yeo","ye","o","wa","wae","oe","yo","u","wo","we","wi","yu","eu","ui","i"];
const JONG = ["","k","k","k","n","n","n","t","l","k","m","l","l","l","p","l","m","p","p","t","t","ng","t","t","k","t","p","t"];

function romanize(s: string) {
  let out = "";
  for (const ch of s) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) out += ch;
    else out += CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + JONG[c % 28];
  }
  return out;
}

export function normalize(s: string) {
  return s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** 소리가 비슷하면 같은 문자열에 가까워지도록 뭉갠 키 */
function soundKey(s: string) {
  return romanize(normalize(s))
    .replace(/ch/g, "#").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/#/g, "c").replace(/y/g, "i").replace(/q/g, "k").replace(/x/g, "ks")
    .replace(/ph|f/g, "p").replace(/v/g, "b").replace(/z/g, "j").replace(/r/g, "l")
    .replace(/eu/g, "u").replace(/eo/g, "o").replace(/(.)\1+/g, "$1");
}

function ratio(a: string, b: string) {
  if (!a || !b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}

// ── 한글 표기와 영문 표기 비교 ──
// 모음은 옮겨 적는 사람마다 달라서(리도어/레도어) 버리고 자음 뼈대만 비교한다.
// 예) Redoor → "lt", 리도어 → "lt" / FuturePeerClub → "pcpklp", 퓨처피어클럽 → "pcpklp"
const K_CHO = ["k","k","n","t","t","l","m","p","p","s","s","","c","c","c","k","t","p","h"];
const K_JONG = ["","k","k","k","n","n","n","t","l","k","m","l","l","l","p","l","m","p","p","t","t","n","t","t","k","t","p","t"];
const DIGITS = ["zero","one","two","three","four","five","six","seven","eight","nine"];

function latinBones(word: string) {
  let w = word.replace(/(.)\1+/g, "$1");
  w = w.replace(/^kn/, "n").replace(/^wr/, "r").replace(/^x/, "z").replace(/mb$/, "m").replace(/gh(?=t|$)/g, "");
  // 대문자는 이미 정해진 소리. 아래 규칙이 다시 건드리지 않게 한다.
  w = w.replace(/ture/g, "Ce").replace(/[ts]ion/g, "SeN").replace(/tch|ch|dge/g, "C").replace(/sch|sh|th/g, "S")
    .replace(/ph/g, "P").replace(/ck/g, "K").replace(/ng(?![aeiou])/g, "N").replace(/c(?=[eiy])/g, "S").replace(/x/g, "KeS");
  w = w.replace(/r(?=e?$|[^aeiouy])/g, ""); // 모음 앞이 아닌 r은 한글로 옮기면 사라진다
  const map: Record<string, string> = { b: "p", v: "p", f: "p", p: "p", d: "t", t: "t", g: "k", c: "k", k: "k", q: "k", j: "c", z: "c", s: "s", l: "l", r: "l", m: "m", n: "n" };
  return [...w].map((ch, i) => (/[A-Z]/.test(ch) ? ch.toLowerCase() : ch === "h" ? (i === 0 ? "h" : "") : (map[ch] ?? ""))).join("");
}
function hangulBones(word: string) {
  let out = "", tail = "";
  [...word].forEach((ch, i) => {
    const c = ch.charCodeAt(0) - 0xac00;
    const cho = Math.floor(c / 588);
    const head = cho === 18 && i > 0 ? "" : K_CHO[cho];
    if (head !== tail) out += head; // 블루의 ㄹㄹ처럼 이어진 같은 소리는 하나로
    tail = K_JONG[c % 28];
    out += tail;
    if (c % 28 === 21) tail = ""; // ㅇ받침 뒤의 ㄴ은 다른 소리
  });
  return out;
}
function bones(s: string) {
  return (s.normalize("NFC").replace(/['’]/g, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\d/g, (d) => ` ${DIGITS[+d]} `)
    .toLowerCase().match(/[가-힣]+|[a-z]+/g) ?? []).map((w) => (/[a-z]/.test(w) ? latinBones(w) : hangulBones(w))).join("");
}
const isHangul = (s: string) => /[가-힣]/.test(s);

function sameSound(a: string, b: string) {
  if (isHangul(a) === isHangul(b)) return false;
  const [ko, en] = isHangul(a) ? [a, b] : [b, a];
  const e = bones(en), k = bones(ko);
  // 성씨 이(Lee), 임(Lim)처럼 영문에서 L이 붙는 경우
  return [k, /^[이임유류]/.test(ko) ? `l${k}` : k].some((x) => {
    if (x.length < 2 || e.length < 2) return false;
    return x === e || (Math.min(x.length, e.length) >= 5 && ratio(x, e) >= 0.8);
  });
}

/** 검색: 이름 일부만 쳐도, 한글/영문을 바꿔 쳐도 걸린다. */
export function matches(query: string, names: string[]) {
  const q = normalize(query);
  if (!q) return false;
  return names.some((n) => {
    if (normalize(n).includes(q) || sameSound(query, n)) return true;
    const part = bones(query);
    return isHangul(query) !== isHangul(n) && part.length >= 3 && bones(n).includes(part);
  });
}

/** 중복 검사: 부분 일치, 비슷한 철자, 한글/영문으로 다르게 적은 같은 소리 */
export function similar(a: string, b: string) {
  const x = normalize(a), y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  if (short.length >= 2 && long.includes(short)) return true;
  return sameSound(a, b) || ratio(soundKey(a), soundKey(b)) >= 0.72;
}

export function slugify(s: string) {
  return s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "band";
}
