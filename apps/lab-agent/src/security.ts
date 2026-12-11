import { timingSafeEqual } from "node:crypto";
export const PORT = 4318;
export const ORIGIN = `http://127.0.0.1:${PORT}`;
export function allowedRequest(
  host: string | undefined,
  origin: string | undefined,
): boolean {
  return (
    host === `127.0.0.1:${PORT}` && (origin === undefined || origin === ORIGIN)
  );
}
export function sameSecret(
  actual: string | undefined,
  expected: string,
): boolean {
  if (typeof actual !== "string") return false;
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function sessionValid(
  token: string | undefined,
  session: { token: string; expires: number } | undefined,
  now = Date.now(),
): boolean {
  return !!session && now < session.expires && sameSecret(token, session.token);
}
export const LAB_ID = "navigation-files";
export const IMAGE = "devops-academy-navigation:1";
export const CONTAINER = "devops-academy-navigation";
export const LABS = Object.freeze({
 "site-recovery":{id:"site-recovery",version:"1.0.0",image:"devops-academy-network:1",container:"devops-academy-site-recovery"},
 "release-publish":{id:"release-publish",version:"1.0.0",image:"devops-academy-compose:1",container:"devops-academy-release-publish-proxy-1"},
 "compose-release":{id:"compose-release",version:"1.0.0",image:"devops-academy-compose:1",container:"devops-academy-compose-release-proxy-1"},
 "ansible-config":{id:"ansible-config",version:"1.0.0",image:"devops-academy-ansible:1",container:"devops-academy-ansible-config"},
 "automation-exam":{id:"automation-exam",version:"1.0.0",image:"devops-academy-postgres:1",container:"devops-academy-automation-exam"},
 "sql-report":{id:"sql-report",version:"1.0.0",image:"devops-academy-postgres:1",container:"devops-academy-sql-report"},
 "rest-report":{id:"rest-report",version:"1.0.0",image:"devops-academy-network:1",container:"devops-academy-rest-report"},
 "python-report":{id:"python-report",version:"1.0.0",image:"devops-academy-first-day:1",container:"devops-academy-python-report"},
 "git-merge":{id:"git-merge",version:"1.0.0",image:"devops-academy-first-day:1",container:"devops-academy-git-merge"},
 "bash-backup":{id:"bash-backup",version:"1.0.0",image:"devops-academy-first-day:1",container:"devops-academy-bash-backup"},
 "backup-recovery":{id:"backup-recovery",version:"1.0.0",image:"devops-academy-first-day:1",container:"devops-academy-backup-recovery"},
  "network-loopback": {id:"network-loopback",version:"1.0.0",image:"devops-academy-network:1",container:"devops-academy-network-loopback"},
  "network-final-exam": {id:"network-final-exam",version:"1.0.0",image:"devops-academy-network:1",container:"devops-academy-network-final-exam"},
  "network-dns-tls": {id:"network-dns-tls",version:"1.0.0",image:"devops-academy-network:1",container:"devops-academy-network-dns-tls"},
  "identity-report": {
    id: "identity-report",
    version: "1.0.0",
    image: "devops-academy-first-day:1",
    container: "devops-academy-identity-report",
  },
  "shift-access": {
    id: "shift-access",
    version: "1.0.0",
    image: "devops-academy-first-day:1",
    container: "devops-academy-shift-access",
  },
  "process-stall": {
    id: "process-stall",
    version: "1.0.0",
    image: "devops-academy-first-day:1",
    container: "devops-academy-process-stall",
  },
  "log-failure": {
    id: "log-failure",
    version: "1.0.0",
    image: "devops-academy-first-day:1",
    container: "devops-academy-log-failure",
  },
  "linux-final-exam": {
    id: "linux-final-exam",
    version: "1.0.0",
    image: "devops-academy-first-day:1",
    container: "devops-academy-linux-final-exam",
  },
  "navigation-files": {
    id: "navigation-files",
    version: "1.0.0",
    image: IMAGE,
    container: CONTAINER,
  },
  "first-day-files": {
    id: "first-day-files",
    version: "1.0.0",
    image: "devops-academy-first-day:1",
    container: "devops-academy-first-day",
  },
});
export type LabId = keyof typeof LABS;
export function getLab(id: unknown = "navigation-files") {
  if (typeof id !== "string" || !Object.hasOwn(LABS, id))
    throw new Error("Лаборатория не входит в разрешённый каталог");
  return LABS[id as LabId];
}
export function createArgs(
  expires = Date.now() + 30 * 60_000,
  id: unknown = "navigation-files",
): string[] {
  const lab = getLab(id);
  return [
    "run",
    "-d",
    "--name",
    lab.container,
    "--label",
    `devops-academy.lab=${lab.id}`,
    "--label",
    `devops-academy.expires=${expires}`,
    "--network",
    "none",
    "--read-only",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--cpus",
    "0.5",
    "--memory",
    lab.image === "devops-academy-postgres:1" ? "512m" : "128m",
    "--memory-swap",
    lab.image === "devops-academy-postgres:1" ? "512m" : "128m",
    "--pids-limit",
    "32",
    "--tmpfs",
    lab.image === "devops-academy-postgres:1" ? "/workspace:rw,noexec,nosuid,size=134217728,uid=1000,gid=1000" : "/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000",
    "--user",
    "1000:1000",
    "--env",
    "ACADEMY_SCENARIO=" + lab.id,
    lab.image,
  ];
}

export const MAX_PAIRING_FAILURES = 5;
/** Docker itself commonly exits 1 too. Only our immutable checker marker proves a completed negative check. */
export function checkerFailure(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const result = error as {
    code?: unknown;
    stdout?: unknown;
    stderr?: unknown;
    killed?: unknown;
    signal?: unknown;
  };
  if (
    result.code !== 1 ||
    result.killed ||
    result.signal ||
    typeof result.stdout !== "string" ||
    (typeof result.stderr === "string" && result.stderr.trim())
  )
    return undefined;
  const marker = "ACADEMY_CHECK_FAILED: ";
  return result.stdout.startsWith(marker)
    ? result.stdout.slice(marker.length).trim()
    : undefined;
}
