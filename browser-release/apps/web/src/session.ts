import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
const endpoint = "https://diepjfzehaxqrklormgw.supabase.co";
const publishable = "sb_publishable_PDzRxClPz23g8nIE9ZTWkw_hNmA8Wrf";
const domain = "@nexus-academy.invalid";
export function loginEmail(value: string) {
  const name = value.replace(/^ +| +$/g, "");
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_]{2,31}$/.test(name)) throw Error("login");
  return name.toLowerCase() + domain;
}
const slot = "nexus-pages-auth-v1";
function connect() {
  try {
    return createClient(endpoint, publishable, {
      auth: {
        storage: window.sessionStorage,
        storageKey: slot,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}
export const cloud = connect();
export let account: { id: string; name: string } | null = null;
export async function initialize() {
  if (!cloud) return;
  try {
    const {
      data: { session },
    } = await cloud.auth.getSession();
    if (session?.user.email?.endsWith(domain)) {
      // Select a local account cache only for the authenticated identity.
      // Offline continuity is scoped to the current session, not a new sign-in.
      if (navigator.onLine) {
        const result = await cloud.auth.getUser();
        if (result.error || result.data.user?.id !== session.user.id) return;
      }
      const id = z.string().uuid().parse(session.user.id);
      const name = session.user.email.slice(0, -domain.length);
      if (loginEmail(name) === session.user.email) account = { id, name };
    }
    cloud.auth.onAuthStateChange((event, session) => {
      if (
        account &&
        (event === "SIGNED_OUT" || (session && session.user.id !== account.id))
      ) {
        closing = true;
        location.replace("/DevOps/");
      }
    });
  } catch {
    account = null;
  }
}
export async function logout() {
  closing = true;
  try {
    await cloud?.auth.signOut({ scope: "local" });
  } finally {
    sessionStorage.removeItem(slot);
    location.replace("/DevOps/");
  }
}

let closing = false;
export const active = () => !!account && !closing;

// Bind every request, including an INSERT with a server-default user_id,
// to the verified session instead of resolving a potentially newer login.
export async function accountClient() {
  if (!account || !active() || !cloud) throw Error();
  const token = (await cloud.auth.getSession()).data.session?.access_token;
  if (
    !token ||
    (await cloud.auth.getUser(token)).data.user?.id !== account.id ||
    !active()
  )
    throw Error();
  return createClient(endpoint, publishable, {
    accessToken: async () => (active() ? token : null),
  });
}
