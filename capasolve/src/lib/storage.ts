import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

// SERVER-ONLY: object-storage credentials are read from server env vars and never from VITE_*.
const env = typeof window === "undefined" ? process.env : ({} as NodeJS.ProcessEnv);

const endpoint = env.AWS_ENDPOINT_URL_S3;
const region = env.AWS_REGION || "us-east-2";
const accessKeyId = env.AWS_ACCESS_KEY_ID;
const secretAccessKey = env.AWS_SECRET_ACCESS_KEY;

export const BUCKET_NAME = env.NEON_BUCKET_NAME || "assets";

export const s3Client = new S3Client({
  endpoint,
  region,
  credentials:
    accessKeyId && secretAccessKey
      ? {
          accessKeyId,
          secretAccessKey,
        }
      : undefined,
  forcePathStyle: true,
});

/**
 * Neon S3 Object Storage API
 */
export async function uploadAsset(
  key: string,
  body: Uint8Array | Buffer | string,
  contentType: string = "application/octet-stream",
) {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: typeof body === "string" ? Buffer.from(body) : body,
    ContentType: contentType,
  });

  return await s3Client.send(command);
}

export async function getAsset(key: string) {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  const response = await s3Client.send(command);
  if (response.Body) {
    const byteArray = await response.Body.transformToByteArray();
    return new TextDecoder().decode(byteArray);
  }
  return null;
}

export async function listAssets(prefix?: string) {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: prefix,
  });

  const response = await s3Client.send(command);
  return (
    response.Contents?.map((item) => ({
      key: item.Key,
      size: item.Size,
      lastModified: item.LastModified,
    })) || []
  );
}

export async function deleteAsset(key: string) {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await s3Client.send(command);
}
