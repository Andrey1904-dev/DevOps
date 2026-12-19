import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
export const examRegistry: Plugin = {
  name: "workshop-exam-comparisons",
  enforce: "pre",
  load(id) {
    if (!id.endsWith("/browser-release/content/service-route.json")) return;
    // Only a comparison value goes to the static client. This is a learning
    // aid, not a trusted certification service.
    const topics = JSON.parse(readFileSync(id, "utf8"));
    for (const t of topics) {
      t.exam[1] = createHash("sha256")
        .update(t.id + "\n" + t.exam[1])
        .digest("hex");
    }
    return JSON.stringify(topics);
  },
};
