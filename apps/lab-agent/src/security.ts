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
export function createArgs(expires = Date.now() + 30 * 60_000): string[] {
  return [
    "run",
    "-d",
    "--name",
    CONTAINER,
    "--label",
    "devops-academy.lab=navigation-files",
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
    "128m",
    "--memory-swap",
    "128m",
    "--pids-limit",
    "32",
    "--tmpfs",
    "/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000",
    "--user",
    "1000:1000",
    IMAGE,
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
