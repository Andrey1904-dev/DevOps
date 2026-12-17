// Read-only exercise data. Input never reaches a host shell.
const groupCases: Record<string, string>[] = [
  {
    "id -G": "1000 720 810",
    "ls -ln /srv/till.cfg": "-rw-r----- 1 1000 720 32 Dec 17 10:00 /srv/till.cfg",
    "cat /proc/416/status": "Pid:\t416\nUid:\t410 410 410 410\nGid:\t410 410 410 410\nGroups:\t810 1720",
  },
  {
    "id -G": "1000 604 910",
    "ls -ln /opt/report.ini": "-rw------- 1 1000 640 48 Dec 17 11:00 /opt/report.ini",
    "cat /proc/853/status": "Pid:\t853\nUid:\t530 530 530 530\nGid:\t530 530 530 530\nGroups:\t640 910",
  },
];

export function trainingFiles(exam: boolean) {
  const root = exam ? "/srv/green" : "/srv/blue";
  const config = exam ? "settings" : "conf";
  const files: Record<string, string> = {
    [config + "/service.conf"]: "PORT=" + (exam ? 9010 : 8080) + "\nLOG=logs/access.log",
    [config + "/service.conf.old"]: "PORT=7000",
    "logs/access.log": exam
      ? "15:20 GET /health 200\n15:21 GET /orders 503\n15:22 GET /health 200"
      : "09:40 GET /orders 200\n09:41 GET /health 404\n09:42 GET /orders 200",
  };
  return function read(input: string) {
    const [command, arg = "", ...extra] = input.trim().split(/\s+/);
    const groups = groupCases[Number(exam)];
    const key = input.trim().split(/\s+/).join(" ");
    if (Object.hasOwn(groups, key)) return groups[key];
    if (extra.length === 2 && extra[1] === "logs/access.log") {
      const rows = files["logs/access.log"].split("\n");
      if (command === "tail" && arg === "-n" && /^[1-9]\d*$/.test(extra[0]))
        return rows.slice(-Number(extra[0])).join("\n");
      if (command === "grep" && arg === "-F")
        return rows.filter(row => row.includes(extra[0])).join("\n") || "Совпадений нет.";
    }
    if (command === "ps" && arg === "-eo" &&
      extra.length === 1 && extra[0] === "user,pid,args") {
      return exam
        ? "USER PID COMMAND\nrunner 302 python3 /srv/register.py\nmonitor 317 python3 /srv/monitor.py"
        : "USER PID COMMAND\noperator 209 python3 /srv/monitor.py\nregister 244 python3 /srv/register.py";
    }
    if (command === "ls" && arg === "-l" && extra.length === 1) {
      if (exam && extra[0] === "access/monitor.conf")
        return "-rw-r----- 1 deploy oncall 32 Dec 17 10:00 access/monitor.conf";
      if (!exam && extra[0] === "access/register.conf")
        return "-rw-r----- 1 deploy till 32 Dec 17 10:00 access/register.conf";
    }
    if (command === "ls" && arg === "-ld") {
      const prefix = exam ? "/opt/monitor" : "/srv/nexus";
      const paths = exam ? ["/opt", prefix, prefix + "/private"] : ["/srv", prefix, prefix + "/conf"];
      const blocked = paths[exam ? 2 : 1];
      if (extra.length && extra.every(path => paths.includes(path))) {
        return extra.map(path => [
          path === blocked ? "drwxr-----" : "drwxr-x---",
          "2 deploy", exam ? "observe" : "ops", "4096 Dec 17 10:00", path,
        ].join(" ")).join("\n");
      }
    }
    if (extra.length) return "Здесь можно указать только один путь.";
    if (command === "pwd" && !arg) return root;
    const path = (arg === root ? "" : arg.startsWith(root + "/")
      ? arg.slice(root.length + 1) : arg).replace(/^\.\//, "").replace(/\/$/, "");
    if (command === "ls") {
      if (!path || path === ".") return config + "/  logs/";
      if (path === config || path === "logs")
        return Object.keys(files).filter(name => name.startsWith(path + "/"))
          .map(name => name.slice(path.length + 1)).join("  ");
    }
    if (command === "cat" && Object.hasOwn(files, path)) return files[path];
    return "Проверь команду и путь в учебной папке.";
  };
}

export function hasEvidence(id: string, output: string, expected: string, exam: boolean) {
  const rows = output.split("\n");
  const [first, last] = expected.split(" ");
  switch (id) {
    case "process-groups":
      return Object.values(groupCases[Number(exam)]).every(
        block => output.split("\n\n").includes(block),
      );
    case "config-path":
      return rows.some(row => row.startsWith("drwxr----- ") && row.endsWith(" " + expected));
    case "process-user": {
      const file = first === "register" ? "register" : "monitor";
      return rows.some(row => row === `${expected} python3 /srv/${file}.py`);
    }
    case "config-read":
      return expected === "группа да"
        ? /^-rw-r----- 1 deploy till .* access\/register\.conf$/.test(output)
        : expected === "остальные нет" &&
          /^-rw-r----- 1 deploy oncall .* access\/monitor\.conf$/.test(output);
    case "latest":
      return rows.length === 1 && output.startsWith(first + " GET " + last + " ");
    case "filter":
      return rows.length === 2 && rows[0].startsWith(first + " ") && rows[1].startsWith(last + " ");
    case "locate":
      return output.split(/\s+/).includes("service.conf");
    default:
      return output.includes(expected);
  }
}
