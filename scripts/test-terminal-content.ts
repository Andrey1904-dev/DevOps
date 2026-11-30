/** Real Docker regression for terminal lesson examples; intentionally not a student task. */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const ids = [
  "terminal-basics",
  "linux-navigation",
  "files-create",
  "files-copy-move",
  "files-read-delete",
  "first-day-finale",
];
for (const id of ids) {
  const lesson = JSON.parse(readFileSync(`content/lessons/${id}.json`, "utf8"));
  const markdown = readFileSync(lesson.markdownPath, "utf8");
  for (const block of lesson.contentBlocks) {
    assert(markdown.includes(`## ${block.title}\n\n${block.body}`));
    for (const match of block.body.matchAll(/`([^`]*)`/gs))
      assert(!match[1].includes("\n"), `${id}: multiline inline sample`);
  }
}
const args = [
  "run",
  "--rm",
  "--network",
  "none",
  "--read-only",
  "--cap-drop",
  "ALL",
  "--security-opt",
  "no-new-privileges",
  "--memory",
  "128m",
  "--memory-swap",
  "128m",
  "--cpus",
  "0.5",
  "--pids-limit",
  "32",
  "--tmpfs",
  "/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000",
  "--user",
  "1000:1000",
  "devops-academy-navigation:1",
  "bash",
  "-c",
  "set -eu\ncd /workspace\n[ \"$(printf 'NEXUS training\\n')\" = 'NEXUS training' ]\n[ \"$(pwd)\" = /workspace ]\nls /tmp >/dev/null\n[ \"$(pwd)\" = /workspace ]\ncd ..\n[ \"$(pwd)\" = / ]\ncd workspace\n[ \"$(pwd)\" = /workspace ]\nmkdir -p /workspace/academy/create/reports\ncd /workspace/academy/create/reports\ntouch draft.txt\nprintf 'NEXUS ready\\n' > status.txt\ntouch status.txt\n[ \"$(cat status.txt)\" = 'NEXUS ready' ]\nmkdir -p /workspace/academy/copy/source /workspace/academy/copy/backup /workspace/academy/copy/archive\nprintf 'NEXUS ready\\n' > /workspace/academy/copy/source/status.txt\nprintf 'Shift note\\n' > /workspace/academy/copy/source/notes.txt\ncp /workspace/academy/copy/source/status.txt /workspace/academy/copy/backup/status.txt\ncmp /workspace/academy/copy/source/status.txt /workspace/academy/copy/backup/status.txt\nmv /workspace/academy/copy/source/notes.txt /workspace/academy/copy/archive/notes.txt\n[ ! -e /workspace/academy/copy/source/notes.txt ]\n[ \"$(cat /workspace/academy/copy/archive/notes.txt)\" = 'Shift note' ]\nmkdir -p /workspace/academy/read\nprintf 'Keep this index\\n' > /workspace/academy/read/keep.txt\nprintf 'Temporary note\\n' > /workspace/academy/read/obsolete.txt\nprintf 'y\\n' | rm -i /workspace/academy/read/obsolete.txt\n[ ! -e /workspace/academy/read/obsolete.txt ]\n[ \"$(cat /workspace/academy/read/keep.txt)\" = 'Keep this index' ]\nmkdir -p /workspace/academy/handoff/active /workspace/academy/handoff/backup /workspace/academy/handoff/archive\nprintf 'Shift handover: storage checked.\\n' > /workspace/academy/handoff/notes.txt\nprintf 'TEMPORARY NOTE\\n' > /workspace/academy/handoff/obsolete.txt\nprintf 'Keep this handoff index.\\n' > /workspace/academy/handoff/keep.txt\nprintf 'NEXUS ready\\n' > /workspace/academy/handoff/active/status.txt\ncp /workspace/academy/handoff/active/status.txt /workspace/academy/handoff/backup/status.txt\nmv /workspace/academy/handoff/notes.txt /workspace/academy/handoff/archive/notes.txt\nprintf 'y\\n' | rm -i /workspace/academy/handoff/obsolete.txt\ncmp /workspace/academy/handoff/active/status.txt /workspace/academy/handoff/backup/status.txt\n[ \"$(cat /workspace/academy/handoff/active/status.txt)\" = 'NEXUS ready' ]\n[ \"$(cat /workspace/academy/handoff/keep.txt)\" = 'Keep this handoff index.' ]\n[ \"$(cat /workspace/academy/handoff/archive/notes.txt)\" = 'Shift handover: storage checked.' ]\n[ ! -e /workspace/academy/handoff/notes.txt ]\n[ ! -e /workspace/academy/handoff/obsolete.txt ]\nprintf 'PASS terminal/navigation/create/copy/move/read/delete/finale\\n'\n",
];
process.stdout.write(
  execFileSync("docker", args, {
    encoding: "utf8",
    timeout: 60_000,
    maxBuffer: 64 * 1024,
  }),
);
