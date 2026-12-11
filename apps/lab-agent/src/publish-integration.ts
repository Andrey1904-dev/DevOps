import { publishLab, publishedDigest } from "./publishLab";
import { execFileSync as exec } from "node:child_process";
import assert from "node:assert/strict";
const expires = Date.now() + 180000;
const proxy = "devops-academy-release-publish-proxy-1";
const command = (text: string) =>
  exec("docker", ["exec", proxy, "sh", "-ec", text], { encoding: "utf8" });
async function checkStage(version: string) {
  for (let i = 0; i < 30; i++) {
    try {
      return await publishLab("check", expires);
    } catch (e) {
      if (
        (e as { stdout?: string }).stdout?.includes(
          "Подтверждён этап " + version,
        )
      )
        throw e;
      if (i === 29) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw Error("No result");
}
await publishLab("start", expires);
try {
  await assert.rejects(
    () => checkStage("v1"),
    (e) => (e as { stdout: string }).stdout.includes("Подтверждён этап v1"),
  );
  command(
    'printf \'{"release":"v2","digest":"sha256:0000000000000000000000000000000000000000000000000000000000000000"}\' > /tmp/release.json',
  );
  await assert.rejects(() => publishLab("deploy", expires));
  command("python3 /opt/academy/publish-release.py publish v2");
  const plan = JSON.parse(command("cat /tmp/release.json"));
  const baseImage = exec(
    "docker",
    [
      "inspect",
      "--format",
      "{{.Image}}",
      "devops-academy-release-publish-app-1",
    ],
    { encoding: "utf8" },
  ).trim();
  assert.match(plan.digest, /^sha256:[0-9a-f]{64}$/);
  await publishLab("deploy", expires);
  command("nginx -s reload -c /opt/academy/nginx.conf");
  // Update without rollback must never pass.
  await assert.rejects(
    () => checkStage("v2"),
    (e) => (e as { stdout: string }).stdout.includes("Подтверждён этап v2"),
  );
  assert.equal(publishedDigest(), plan.digest);
  const importedTag = exec(
    "docker",
    [
      "inspect",
      "--format",
      "{{.Config.Image}}",
      "devops-academy-release-publish-app-1",
    ],
    { encoding: "utf8" },
  ).trim();
  assert(importedTag.startsWith("devops-academy-release:"));
  assert.notEqual(
    exec(
      "docker",
      [
        "inspect",
        "--format",
        "{{.Image}}",
        "devops-academy-release-publish-app-1",
      ],
      { encoding: "utf8" },
    ).trim(),
    baseImage,
  );
  command('printf \'{"release":"v1"}\' > /tmp/release.json');
  await publishLab("deploy", expires);
  command("nginx -s reload -c /opt/academy/nginx.conf");
  assert.match(await checkStage("v1"), /возврат исходного образа v1/);
  assert.match(await publishLab("check", expires), new RegExp(plan.digest));
  await publishLab("reset", expires);
  assert.equal(publishedDigest(), "");
  assert.equal(
    exec(
      "docker",
      [
        "inspect",
        "--format",
        "{{.Image}}",
        "devops-academy-release-publish-app-1",
      ],
      { encoding: "utf8" },
    ).trim(),
    baseImage,
  );
  assert.throws(() =>
    exec("docker", ["image", "inspect", importedTag], { stdio: "pipe" }),
  );
  assert.equal(
    command(
      "curl -sS -o /dev/null -w '%{http_code}' http://registry:5000/v2/nexus-release/manifests/" +
        plan.digest,
    ).trim(),
    "404",
  );
  const network = JSON.parse(
    exec(
      "docker",
      ["network", "inspect", "devops-academy-release-publish_lab"],
      { encoding: "utf8" },
    ),
  )[0];
  assert(network.Internal);
  for (const service of ["app", "proxy", "registry"]) {
    const info = JSON.parse(
      exec(
        "docker",
        ["inspect", "devops-academy-release-publish-" + service + "-1"],
        { encoding: "utf8" },
      ),
    )[0];
    assert(info.HostConfig.ReadonlyRootfs);
    assert(!info.HostConfig.Privileged);
    assert(!info.Mounts.some((m: { Type: string }) => m.Type === "bind"));
    assert.deepEqual(info.HostConfig.PortBindings, {});
  }
  await assert.rejects(() => publishLab("check", expires));
  console.log(
    "PASS student publication by digest, actual new image + HTTP v2, no credit without rollback, baseline image restored, reset",
  );
} finally {
  await publishLab("stop", expires);
}
