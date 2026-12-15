// 공연 기록에 올리는 파일 이름 규칙. 화면과 서버가 함께 쓴다.
// 사진은 abc.jpg, 동영상은 abc.mp4(또는 .webm, .mov)이고 동영상의 대표 그림은 같은 이름의 abc.jpg다.
export const VIDEO_EXT = ["mp4", "webm", "mov"] as const;
export const isVideo = (name: string) => /\.(mp4|webm|mov)$/i.test(name);
/** 목록이나 카드에 쓸 그림. 동영상이면 대표 그림. */
export const coverOf = (name: string) => name.replace(/\.(mp4|webm|mov)$/i, ".jpg");
export const MAX_MEDIA = 10;
export const MAX_VIDEO = 300 * 1024 * 1024;
