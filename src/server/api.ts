import { createHash, randomBytes } from "node:crypto";
import sharp from "sharp";
import { store, type Option, type Poll } from "./store.ts";

const week = 7 * 24 * 60 * 60 * 1000;
const token = () => randomBytes(24).toString("hex");
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
class Invalid extends Error {}
function field(form: FormData, name: string, max: number, optional = false) {
  const text = form.get(name);
  if (
    typeof text !== "string" ||
    text.length > max ||
    (!optional && !text.trim())
  )
    throw new Invalid("Check the question, labels and prompts.");
  return text.trim();
}
async function option(form: FormData, index: number): Promise<Option> {
  const label = field(form, "label" + index, 60);
  const prompt = field(form, "prompt" + index, 1500, true);
  const file = form.get("image" + index);
  if (!(file instanceof File) || file.size > 4 * 1024 ** 2 || file.size === 0)
    throw new Invalid("Each image must be at most 4 MB.");
  try {
    const pipeline = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 6000000,
      failOn: "error",
    });
    const info = await pipeline.metadata();
    if (
      !["png", "webp"].includes(info.format) ||
      Math.max(info.width, info.height) > 4096 ||
      (info.pages ?? 1) > 1
    )
      throw Error();
    // Re-encoding strips filenames, profiles, comments and EXIF from the public asset.
    const data = await pipeline
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 89 })
      .toBuffer();
    return {
      label,
      prompt,
      image: "data:image/webp;base64," + data.toString("base64"),
    };
  } catch {
    throw new Invalid(
      "Use a still PNG or WebP, up to 6 megapixels and 4096 px per side."
    );
  }
}
async function boundedForm(req: Request) {
  const max = 9 * 1024 ** 2;
  if (!req.body || Number(req.headers.get("content-length")) > max)
    throw new Invalid("Upload too large.");
  const reader = req.body.getReader(),
    parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Invalid("Upload too large.");
    }
    parts.push(new Uint8Array(value));
  }
  try {
    return await new Response(new Blob(parts), {
      headers: req.headers,
    }).formData();
  } catch {
    throw new Invalid("The upload was incomplete.");
  }
}
export async function handle(req: Request, id?: string) {
  const cookie = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)blindui=([a-f0-9]{48})(?:;|$)/)?.[1];
  const visitor = cookie ?? token();
  const respond = (body: unknown, status = 200) => {
    const res = Response.json(body, { headers, status });
    if (!cookie || (id === undefined && status === 201))
      res.headers.set(
        "Set-Cookie",
        "blindui=" +
          visitor +
          "; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax" +
          (new URL(req.url).protocol === "https:" ? "; Secure" : "")
      );
    return res;
  };
  const fail = (error: string, status: number) => respond({ error }, status);
  const missing = () =>
    fail("This poll has expired, was removed or does not exist.", 404);
  try {
    if (req.method !== "GET" && req.headers.get("x-blindui") !== "1")
      return fail("Open this poll in BlindUI.", 403);
    const key = id ?? token();
    if (!/^[0-9a-f]{48}$/.test(key)) return missing();
    const actor = createHash("sha256")
      .update(key + visitor)
      .digest("hex");
    const flipped = parseInt(actor[0], 16) % 2;
    if (id === undefined) {
      const form = await boundedForm(req);
      const question = field(form, "question", 160);
      const poll: Poll = {
        id: key,
        question,
        expires: Date.now() + week,
        owner: actor,
        options: [await option(form, 0), await option(form, 1)],
      };
      if (!(await store({ action: "create", id: key, poll, actor })))
        return fail("Unable to create poll.", 503);
      return respond({ id: key }, 201);
    }
    if (req.method === "DELETE") {
      return (await store({ action: "delete", id, actor })) === "deleted"
        ? respond({ deleted: true })
        : missing();
    }
    const voting = req.method === "POST";
    let choice: number | undefined;
    if (voting) {
      if (!cookie) return fail("Enable cookies and reload before voting.", 403);
      const side = req.headers.get("x-choice");
      if (side !== "0" && side !== "1") return fail("Choose A or B.", 400);
      choice = Number(side) ^ flipped;
    }
    const snapshot = await store({
      action: voting ? "vote" : "read",
      id,
      actor,
      choice,
    });
    if (!snapshot || snapshot === "deleted") return missing();
    const { poll, counts, picked } = snapshot;
    const owner = actor === poll.owner;
    const reveal = owner || picked !== null;
    return respond({
      question: poll.question,
      expires: poll.expires,
      owner,
      picked: picked === null ? null : picked ^ flipped,
      options: [0, 1].map((pos) => {
        const i = pos ^ flipped,
          item = poll.options[i];
        return reveal ? { ...item, count: counts[i] } : { image: item.image };
      }),
    });
  } catch (e) {
    return e instanceof Invalid
      ? fail(e.message, 400)
      : fail("Storage unavailable. Please retry.", 503);
  }
}
