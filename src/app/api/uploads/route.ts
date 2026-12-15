import fs from "fs";
import path from "path";
import crypto from "crypto";
import { requireUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";

// POST /api/uploads — device photo upload (profile photo / agency display pic).
// Stores the file under <project>/uploads and returns a URL served by
// GET /api/uploads/[file] (works identically in dev and standalone builds,
// unlike files dropped into public/ at runtime).
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export async function POST(req: Request) {
  try {
    await requireUser(); // any signed-in role may upload their own picture
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return fail("Please choose a photo to upload.", 422);
    const ext = EXT_BY_MIME[file.type];
    if (!ext) return fail("Unsupported file type. Please upload a JPG, PNG or WebP image.", 422);
    if (file.size > MAX_BYTES) return fail("Photo is too large — please pick one under 5 MB.", 422);

    await fs.promises.mkdir(UPLOADS_DIR, { recursive: true });
    const name = `${crypto.randomUUID()}.${ext}`;
    await fs.promises.writeFile(path.join(UPLOADS_DIR, name), Buffer.from(await file.arrayBuffer()));
    return ok({ url: `/api/uploads/${name}` });
  } catch (err) {
    return handleError(err);
  }
}
