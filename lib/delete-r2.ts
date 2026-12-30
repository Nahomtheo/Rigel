import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { r2 } from "./r2";

type R2ImageInput =
  | string
  | {
      url?: unknown;
      publicId?: unknown;
      public_id?: unknown;
      publicid?: unknown;
    }
  | null
  | undefined;

const getR2Key = (value?: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    const publicUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
    if (!publicUrl) return null;
    const baseUrl = new URL(publicUrl);
    if (url.origin !== baseUrl.origin) return null;
    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    if (basePath && !url.pathname.startsWith(`${basePath}/`)) return null;
    return decodeURIComponent(url.pathname.slice(basePath.length + 1)) || null;
  } catch {
    return trimmed.replace(/^\/+/, "") || null;
  }
};

export async function deleteR2Object(value?: unknown) {
  const key = getR2Key(value);
  if (!key) return;
  try {
    await r2.send(new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
    }));
  } catch (error) {
    console.error("Failed to delete R2 object:", key, error);
  }
}

export async function deleteR2Images(items: R2ImageInput[]) {
  const keys = new Set<string>();
  for (const item of items) {
    if (!item) continue;
    if (typeof item === "string") {
      const key = getR2Key(item);
      if (key) keys.add(key);
      continue;
    }
    const key = getR2Key(item.publicId ?? item.public_id ?? item.publicid ?? item.url);
    if (key) keys.add(key);
  }

  await Promise.allSettled([...keys].map((key) =>
    r2.send(new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
    })).catch((error) => {
      console.error("Failed to delete R2 object:", key, error);
    })
  ));
}
