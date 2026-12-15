// 서비스 이름이 정해지면 여기만 바꾸면 화면, 공유 카드, 공유 문구에 모두 반영된다.
export const SITE_NAME = "떼창";
export const SITE_URL = process.env.SITE_URL ?? "http://localhost:3000";
/** 카드에 찍히는 주소. 공개 주소가 없으면 비워 둔다. */
export const SITE_HOST = process.env.SITE_URL ? new URL(process.env.SITE_URL).host : "";
export const DEMO_LOGIN = process.env.DEMO_LOGIN === "1";
