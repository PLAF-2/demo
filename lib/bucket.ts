// 동영상을 두는 저장 버킷(S3 호환). BUCKET_* 환경 변수가 없으면 쓰지 않고 로컬 디스크에 둔다.
import { createReadStream } from "node:fs";
import { AbortMultipartUploadCommand, CompleteMultipartUploadCommand, CreateMultipartUploadCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListPartsCommand, PutBucketCorsCommand, S3Client, UploadPartCommand, type Part } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const env = process.env;
const Bucket = env.BUCKET_NAME ?? "";
export const hasBucket = Boolean(Bucket && env.BUCKET_ENDPOINT && env.BUCKET_KEY_ID && env.BUCKET_SECRET);
let client: S3Client | undefined;
const s3 = () => (client ??= new S3Client({
  endpoint: env.BUCKET_ENDPOINT, region: env.BUCKET_REGION || "auto", forcePathStyle: env.BUCKET_PATH_STYLE === "1",
  credentials: { accessKeyId: env.BUCKET_KEY_ID!, secretAccessKey: env.BUCKET_SECRET! },
  // 브라우저가 직접 보내는 주소에 체크섬이 섞이지 않게 한다
  requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
}));
export const TYPES: Record<string, string> = { jpg: "image/jpeg", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };
const typeOf = (key: string) => TYPES[key.split(".").pop()!] ?? "application/octet-stream";

/** 나눠 올리기 시작: 조각마다 브라우저가 바로 보낼 수 있는 주소를 준다 */
export async function startParts(Key: string, parts: number) {
  const { UploadId } = await s3().send(new CreateMultipartUploadCommand({ Bucket, Key, ContentType: typeOf(Key) }));
  const urls = await Promise.all(Array.from({ length: parts }, (_, i) =>
    getSignedUrl(s3(), new UploadPartCommand({ Bucket, Key, UploadId, PartNumber: i + 1 }), { expiresIn: 12 * 3600 })));
  return { uploadId: UploadId!, urls };
}
export async function finishParts(Key: string, UploadId: string) {
  const parts: Part[] = [];
  let PartNumberMarker: string | undefined;
  do {
    const r = await s3().send(new ListPartsCommand({ Bucket, Key, UploadId, PartNumberMarker }));
    parts.push(...(r.Parts ?? []));
    PartNumberMarker = r.IsTruncated ? r.NextPartNumberMarker : undefined;
  } while (PartNumberMarker);
  await s3().send(new CompleteMultipartUploadCommand({ Bucket, Key, UploadId, MultipartUpload: { Parts: parts.map((p) => ({ ETag: p.ETag, PartNumber: p.PartNumber })) } }));
}
export const abortParts = (Key: string, UploadId: string) => s3().send(new AbortMultipartUploadCommand({ Bucket, Key, UploadId }));
/** 없으면 -1 */
export const sizeOf = (Key: string) => s3().send(new HeadObjectCommand({ Bucket, Key })).then((r) => r.ContentLength ?? -1, () => -1);
export const headOf = async (Key: string) => Buffer.from(await (await s3().send(new GetObjectCommand({ Bucket, Key, Range: "bytes=0-15" }))).Body!.transformToByteArray());
export const urlOf = (Key: string, expiresIn = 6 * 3600) => getSignedUrl(s3(), new GetObjectCommand({ Bucket, Key, ResponseContentType: typeOf(Key) }), { expiresIn });
export const putFile = (Key: string, file: string) => new Upload({ client: s3(), params: { Bucket, Key, Body: createReadStream(file), ContentType: typeOf(Key) }, queueSize: 2, partSize: 8 * 1024 * 1024 }).done();
export const removeObject = (Key: string) => s3().send(new DeleteObjectCommand({ Bucket, Key }));
export const allowOrigin = (origin: string) => s3().send(new PutBucketCorsCommand({ Bucket, CORSConfiguration: { CORSRules: [
  { AllowedOrigins: [origin], AllowedMethods: ["GET", "HEAD", "PUT"], AllowedHeaders: ["*"], ExposeHeaders: ["ETag"], MaxAgeSeconds: 3600 }] } }));
