import { z } from "zod";
import blocks from "../../../content/first-job.json";
import guides from "../../../content/junior.json";
import { db, guestDb } from "./storage";
export const taskIds = new Set([
  ...blocks.flatMap((b) => b.labs),
  "portfolio",
  ...guides.flatMap((g) => g.parts.map((p) => "jr-" + p)),
]);
const b64 = z
  .string()
  .max(512)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/);
export const packet = z.strictObject({
  body: z.string().max(320),
  key: b64,
  signature: b64,
});
export type Packet = z.infer<typeof packet>;
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const decode = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
export async function inspect(task: string, raw: unknown, pin?: string) {
  const receipt = packet.parse(raw);
  const { body, key, signature } = receipt;
  const [code, issued, digest] = z
    .tuple([z.string(), z.number().int(), z.string().regex(/^[a-f0-9]{64}$/)])
    .parse(JSON.parse(body));
  const started = Number(code.split(".")[2]);
  if (
    !taskIds.has(task) ||
    !code.startsWith(task + ".") ||
    !/^[-a-z0-9]+\.[a-f0-9]{32}\.\d{13}$/.test(code) ||
    issued < started ||
    issued > Date.now() ||
    issued - started > 86400000 ||
    JSON.stringify([code, issued, digest]) !== body
  )
    throw Error();
  const pub = decode(key);
  const fp = hex(
    new Uint8Array(await crypto.subtle.digest("SHA-256", pub)),
  ).slice(0, 20);
  if (pin !== undefined && fp !== pin.trim()) throw Error();
  const k = await crypto.subtle.importKey(
    "spki",
    pub,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  if (
    !(await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      k,
      decode(signature),
      new TextEncoder().encode(body),
    ))
  )
    throw Error();
  return { receipt, code, issued, digest, started };
}
export async function accept(
  task: string,
  raw: unknown,
  pin: string,
  current: string | null,
) {
  const { receipt, code, issued, digest, started } = await inspect(
    task,
    raw,
    pin,
  );
  // An active attempt always requires the original code and expiry checks.
  if (current !== null && (code !== current || Date.now() - started > 86400000))
    throw Error();
  const id = "proof:" + task;
  await db.transaction("rw", db.settings, async () => {
    const existing = await db.settings.get(id);
    if (
      (current === null
        ? existing !== undefined
        : existing?.value !== current) ||
      (await db.settings.get("used:" + digest))
    )
      throw Error();
    await db.settings.bulkPut([
      { id, value: "ok:" + issued },
      { id: "used:" + digest, value: true },
      { id: "signed:" + task, value: receipt },
    ]);
  });
}

// Older Pages profiles kept only the acceptance time and used digest.
// A file by itself cannot create a legacy confirmation.
export async function legacyReceipt(file: File, pin: string) {
  if (file.size > 2048) throw Error();
  const raw = packet.parse(JSON.parse(await file.text()));
  const task = z.string().parse(JSON.parse(raw.body)[0]).split(".")[0];
  const { issued, digest } = await inspect(task, raw, pin);
  const [entry, used] = await guestDb.settings.bulkGet([
    "proof:" + task,
    "used:" + digest,
  ]);
  if (entry?.value !== "ok:" + issued || used?.value !== true) throw Error();
  await accept(task, raw, pin, null);
}
