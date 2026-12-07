import type { Readable, Writable } from "node:stream";
import { ObjectStorageService } from "./objectStorage";
import { isIssuedDigitalStoragePath } from "./digitalProductPolicy";

/**
 * Files of digital products live under PRIVATE_OBJECT_DIR/digital-products/. They are
 * never public and never on the CDN: the only way out is the ownership-checked download
 * route, and the generic /storage/objects route refuses this folder.
 */
const service = new ObjectStorageService();

function fileFor(storagePath: string) {
  if (!isIssuedDigitalStoragePath(storagePath)) throw new Error("Not a digital product storage path");
  return service.getPrivateObjectFile(storagePath);
}

/** 15-minute signed PUT the admin's browser uploads to. */
export function signDigitalUpload(storagePath: string): Promise<string> {
  if (!isIssuedDigitalStoragePath(storagePath)) throw new Error("Not a digital product storage path");
  return service.getPrivateObjectUploadURL(storagePath, 900);
}

/** Size as stored, or null when nothing was uploaded to that path. */
export async function statDigitalObject(storagePath: string): Promise<{ sizeBytes: number } | null> {
  const file = fileFor(storagePath);
  const [exists] = await file.exists();
  if (!exists) return null;
  const [metadata] = await file.getMetadata();
  return { sizeBytes: Number(metadata.size ?? 0) };
}

export function openDigitalObject(storagePath: string): Readable {
  return fileFor(storagePath).createReadStream();
}

/** Server-side write of a file the server itself fetched (import from the company CDN). */
export function writeDigitalObject(storagePath: string, contentType: string): Writable {
  return fileFor(storagePath).createWriteStream({ resumable: false, contentType });
}

export async function deleteDigitalObject(storagePath: string): Promise<void> {
  await fileFor(storagePath).delete({ ignoreNotFound: true });
}
