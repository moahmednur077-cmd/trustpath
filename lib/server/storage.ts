import crypto from "node:crypto";
import { nanoid } from "nanoid";
import { admin } from "@/lib/supabase/admin";
import { ACCEPTED_MIME, MAX_FILE_MB } from "@/lib/schemas";
import { ApiError } from "@/lib/server/api";

export const BUCKET = "documents";

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "image/svg+xml": "svg",
};

export function validateUpload(file: File | null): File {
  if (!file || typeof file === "string" || file.size === 0) {
    throw new ApiError(400, "Please upload your document first.");
  }
  if (!(ACCEPTED_MIME as readonly string[]).includes(file.type)) {
    throw new ApiError(400, "That file type isn't supported. Please upload a JPG, PNG, WebP or PDF.");
  }
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new ApiError(400, `That file is too large. Please keep it under ${MAX_FILE_MB} MB.`);
  }
  return file;
}

export function sha256(bytes: Uint8Array): string {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

export async function uploadDocument(userId: string, kind: "license" | "transcript", bytes: Uint8Array, mime: string) {
  const path = `${userId}/${kind}/${nanoid(12)}.${EXT[mime] ?? "bin"}`;
  const { error } = await admin().storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (error) throw new ApiError(502, "We couldn't save your document. Please try again.");
  return { path, hash: sha256(bytes) };
}

export async function downloadDocument(path: string): Promise<Buffer | null> {
  const { data, error } = await admin().storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function removeDocuments(paths: string[]) {
  if (paths.length === 0) return;
  await admin().storage.from(BUCKET).remove(paths);
}
