import "server-only";
import { unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { db } from "./db";

/** Private file storage, outside public/: files are never served, only read by the analysis step.
 * On Vercel the app folder is read-only, so files go to the instance temp folder (ephemeral:
 * fine for the hackathon, where a file is only needed while it is analysed; object storage
 * such as Vercel Blob is the production follow-up). */
export const STORAGE_ROOT = process.env.VERCEL ? path.join(os.tmpdir(), "austriastart") : path.join(process.cwd(), "storage");
export const CHAT_DOCUMENT_DIR = path.join(STORAGE_ROOT, "chat-documents");

/** Account deletion: removes all of a user's stored chat documents from disk (rows cascade). */
export async function removeChatDocumentFiles(userId: string): Promise<void> {
  const docs = await db.chatDocument.findMany({ where: { userId }, select: { storedName: true } });
  for (const d of docs) await unlink(path.join(CHAT_DOCUMENT_DIR, d.storedName)).catch(() => undefined);
}
