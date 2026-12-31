import { spawn } from "node:child_process";

const isWin = process.platform === "win32";
const npx = isWin ? "npx.cmd" : "npx";

const children = [
  spawn(npx, ["tsx", "watch", "server/src/index.ts"], { stdio: "inherit", shell: isWin }),
  spawn(npx, ["vite"], { stdio: "inherit", shell: isWin }),
];

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

for (const child of children) {
  child.on("exit", (code) => {
    if (code && code !== 0) {
      shutdown();
    }
  });
}
