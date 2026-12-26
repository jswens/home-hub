/** Runs the server and the web app together, both reloading on changes. `--demo` uses made-up data. */
import { spawn } from "node:child_process";

const env = { ...process.env, ...(process.argv.includes("--demo") ? { HUB_DEMO: "1" } : {}) };
const children = [
  spawn(process.execPath, ["--watch", "server/index.ts"], { stdio: "inherit", env }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js"], { stdio: "inherit", env }),
];
const stop = () => children.forEach((c) => c.kill());
children.forEach((c) => c.on("exit", (code) => {
  stop();
  process.exitCode = code ?? 0;
}));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
