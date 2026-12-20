import { account, cloud } from "./session";

// The worker has no role in accepting results. Only successful UI actions call this.
export async function study(owner: string | undefined, exam?: string) {
  if (!owner || !cloud || owner !== account?.id || !navigator.onLine) return;
  try {
    await cloud
      .rpc("nexus_telegram", {
        action: exam ? "exam" : "study",
        mission: exam ?? null,
      })
      .abortSignal(AbortSignal.timeout(4500));
  } catch {
    /* An offline reminder must never block the local transaction. */
  }
}
