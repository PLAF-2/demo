// 공연 기록에 올리는 파일 이름 규칙. 화면과 서버가 함께 쓴다.
// 사진은 abc.jpg, 동영상은 abc.mp4(또는 .webm, .mov)이고 동영상의 대표 그림은 같은 이름의 abc.jpg다.
export const isVideo = (name: string) => /\.(mp4|webm|mov)$/i.test(name);
/** 목록이나 카드에 쓸 그림. 동영상이면 대표 그림. */
export const coverOf = (name: string) => name.replace(/\.(mp4|webm|mov)$/i, ".jpg");
export const MAX_MEDIA = 10;
const GB = 1024 ** 3;
export const MAX_VIDEO = 2 * GB;
/** 브라우저가 못 여는 형식은 서버에서 MP4로 바꿔야 해서 조금 더 작게 받는다 */
export const MAX_CONVERT = 1 * GB;

// 올린 확장자 → 저장할 확장자. DIRECT는 그대로 재생되고, CONVERT는 서버에서 MP4로 바꾼다.
const DIRECT: Record<string, string> = { mp4: "mp4", m4v: "mp4", mov: "mov", qt: "mov", webm: "webm" };
const CONVERT = ["mkv", "avi", "wmv", "asf", "mpg", "mpeg", "mts", "m2ts", "ts", "3gp", "3g2", "flv", "ogv"];
const MIME: Record<string, string> = { "video/mp4": "mp4", "video/x-m4v": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv", "video/3gpp": "3gp", "video/avi": "avi", "video/x-msvideo": "avi" };
export const VIDEO_ACCEPT = ["video/*", ...[...Object.keys(DIRECT), ...CONVERT].map((e) => `.${e}`)].join(",");

/** 동영상 형식 알아내기. 동영상이 아니거나 모르는 형식이면 null */
export function videoKind(name: string, type = ""): { ext: string; convert: boolean; max: number } | null {
  const e = /\.(\w+)$/.exec(name)?.[1].toLowerCase() ?? "";
  const ext = DIRECT[e] ?? (CONVERT.includes(e) ? e : MIME[type.split(";")[0]]);
  if (!ext) return null;
  const convert = CONVERT.includes(ext);
  return { ext, convert, max: convert ? MAX_CONVERT : MAX_VIDEO };
}
