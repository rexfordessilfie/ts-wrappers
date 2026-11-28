import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const temp = mkdtempSync(join(tmpdir(), "ts-wrappers-pack-"));
const consumer = join(temp, "consumer");
const tsc = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));

function run(file, args, options) {
  execFileSync(file, args, { stdio: "inherit", ...options });
}

function fixture(name, source) {
  writeFileSync(join(consumer, name), source);
}

try {
  run(process.execPath, [process.env.npm_execpath, "build"]);
  run(process.execPath, [process.env.npm_execpath, "pack", "--pack-destination", temp]);
  const archives = readdirSync(temp).filter((name) => name.endsWith(".tgz"));
  assert.equal(archives.length, 1);

  mkdirSync(consumer);
  fixture("package.json", '{"name":"pack-smoke","private":true,"version":"0.0.0"}\n');
  // pnpm injects lifecycle settings that npm interprets as its own configuration.
  const npmEnv = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^npm_config_/i.test(name))
  );
  run("npm", [
    "install", "--offline", "--no-audit", "--no-fund", "--ignore-scripts",
    "--cache", join(temp, "npm-cache"), join(temp, archives[0]),
  ], { cwd: consumer, env: npmEnv });

  const dist = join(consumer, "node_modules", "ts-wrappers", "dist");
  assert.deepEqual(readdirSync(dist).sort(), ["index.d.mts", "index.d.ts", "index.js", "index.mjs"]);
  fixture("require.cjs", `
    const assert = require("node:assert/strict");
    const wrappers = require("ts-wrappers");
    assert.match(require.resolve("ts-wrappers"), /index\\.js$/);
    assert.equal(require("ts-wrappers/dist/index.js"), wrappers);
    assert.equal(require("ts-wrappers/dist/index"), wrappers);
    assert.equal(require("ts-wrappers/dist"), wrappers);
    assert.equal(typeof wrappers.default, "function");
    assert.equal(wrappers.trace((n) => n + 1)(1), 2);
  `);
  fixture("import.mjs", `
    import assert from "node:assert/strict";
    import wrapper, { trace } from "ts-wrappers";
    import { trace as deepTrace } from "ts-wrappers/dist/index.mjs";
    assert.match(import.meta.resolve("ts-wrappers"), /index\\.mjs$/);
    assert.equal(trace, deepTrace);
    assert.equal(typeof wrapper, "function");
    assert.equal(trace((n) => n + 1)(1), 2);
  `);
  run(process.execPath, ["require.cjs"], { cwd: consumer });
  run(process.execPath, ["import.mjs"], { cwd: consumer });

  fixture("require.cts", `
    import wrappers = require("ts-wrappers");
    const value: number = wrappers.trace((n: number) => n + 1)(1);
    const wrapper: typeof wrappers.default = wrappers.default;
  `);
  fixture("import.mts", `
    import wrapper, { trace } from "ts-wrappers";
    const value: number = trace((n: number) => n + 1)(1);
    const factory: typeof wrapper = wrapper;
    // @ts-expect-error trace preserves its input function's parameter type.
    trace((n: number) => n + 1)("1");
  `);
  const flags = ["--noEmit", "--strict", "--skipLibCheck"];
  run(process.execPath, [tsc, ...flags, "--module", "nodenext", "require.cts", "import.mts"], { cwd: consumer });
  run(process.execPath, [tsc, ...flags, "--module", "esnext", "--moduleResolution", "bundler", "import.mts"], { cwd: consumer });
  console.log("Packed CommonJS, ESM, and TypeScript consumers passed");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
