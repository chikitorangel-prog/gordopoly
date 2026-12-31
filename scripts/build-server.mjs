import { build } from "esbuild";

await build({
  entryPoints: ["server/src/index.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: "server/dist/index.mjs",
  external: ["node:*"],
  sourcemap: true,
});

console.log("[build:server] server/dist/index.mjs generado.");
