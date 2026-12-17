// Local, personal study evidence. No network, no commands and no private key on disk.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
const prompt = createInterface({
  input: process.stdin,
  output: process.stdout,
});
const challenge = (await prompt.question("Код попытки > ")).trim();
prompt.close();
const [, task, nonce, time] =
  /^([a-z0-9-]{1,60})\.([a-f0-9]{32})\.(\d{13})$/.exec(challenge ?? "") ?? [];
const now = Date.now();
if (!task || now < Number(time) || now - Number(time) > 86400000)
  throw Error("Нужен свежий код попытки из раздела Лаборатории");
const dir = ".local/first-job-receipts";
const rows = [];
for (const name of await readdir(dir).catch(() => [])) {
  if (!/^[a-f0-9]{32}\.json$/.test(name)) continue;
  const r = JSON.parse(await readFile(join(dir, name), "utf8"));
  if (
    r.issued < Number(time) ||
    r.issued > now ||
    !Number.isSafeInteger(r.issued) ||
    !/^[a-f0-9]{64}$/.test(r.digest)
  )
    continue;
  if (
    task === "portfolio"
      ? r.kind === "portfolio" && name === nonce + ".json"
      : r.kind === "lab" && r.passed === true && r.labId === task
  )
    rows.push(r);
}
const result = rows.sort((a, b) => b.issued - a.issued)[0];
if (!result)
  throw Error("Для этого задания нет успешной проверки после выдачи кода.");
const { publicKey, privateKey } = generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
});
const pub = publicKey.export({ format: "der", type: "spki" });
const body = JSON.stringify([challenge, result.issued, result.digest]);
const signature = sign("sha256", Buffer.from(body), {
  key: privateKey,
  dsaEncoding: "ieee-p1363",
});
const filename = "academy-" + nonce + ".json";
const receipt = JSON.stringify({
  body,
  key: pub.toString("base64"),
  signature: signature.toString("base64"),
});
const output = join(".local", filename);
const claim = join(dir, result.digest + ".used");
try {
  await writeFile(claim, challenge, { flag: "wx", mode: 0o600 });
} catch (e) {
  if (e.code !== "EEXIST" || (await readFile(claim, "utf8")) !== challenge)
    throw Error("Проверка уже использована",{cause:e});
}
try {
  await writeFile(output, receipt, { mode: 0o600, flag: "wx" });
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  const previous = JSON.parse(await readFile(output, "utf8"));
  if (JSON.parse(previous.body)[0] !== challenge)
    throw Error("Нужен новый код",{cause:e});
  pubFrom(previous);
  process.exit(0);
}
function pubFrom(r) {
  console.log(
    output,
    createHash("sha256")
      .update(Buffer.from(r.key, "base64"))
      .digest("hex")
      .slice(0, 20),
  );
}
pubFrom(JSON.parse(receipt));
