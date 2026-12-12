import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' });
const playbook = readFileSync(new URL('./site.yml', import.meta.url), 'utf8');
const id = docker(
  'run', '--pull=never', '-d', '--network', 'none', '--read-only',
  '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
  '--user', '1000:1000', '--memory', '256m', '--pids-limit', '64',
  '--tmpfs', '/workspace:rw,noexec,nosuid,size=33554432,uid=1000,gid=1000',
  'devops-academy-ansible:1',
).trim();
const inside = (...args) => docker('exec', id, ...args);
const file = '/workspace/shift/service.conf';

function applyAndVerify(expected) {
  const output = inside('ansible-playbook', '-i', 'localhost,', '-c', 'local', '/opt/ansible/site.yml');
  const recap = output.split('\n').find(line => /^localhost\s+:\s+ok=/.test(line));
  assert.ok(recap, output);
  assert.match(recap, new RegExp('\\bchanged=' + expected + '\\b'));
  assert.match(recap, /\bunreachable=0\b/);
  assert.match(recap, /\bfailed=0\b/);
  inside('test', '-d', '/workspace/shift');
  inside('test', '-f', file);
  assert.equal(inside('stat', '-c', '%a', '/workspace/shift').trim(), '750');
  assert.equal(inside('stat', '-c', '%a', file).trim(), '640');
  assert.equal(inside('cat', file), 'site=garage\nport=8080\n');
  console.log(recap.trim(), '— содержимое и права 0750/0640 проверены');
}

try {
  inside('/opt/academy/ready.sh');
  assert.equal(inside('cat', '/opt/ansible/site.yml'), playbook, 'В образе другой site.yml');
  inside('test', '!', '-e', '/workspace/shift');
  applyAndVerify(2);
  applyAndVerify(0);
  inside('sh', '-c', 'echo damaged > /workspace/shift/service.conf');
  assert.equal(inside('cat', file), 'damaged\n');
  applyAndVerify(1);
} finally {
  docker('rm', '-f', id);
}
