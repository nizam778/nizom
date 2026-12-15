import * as esbuild from "esbuild";
import fs from "node:fs";
import { nodeModulesPolyfillPlugin } from "esbuild-plugins-node-modules-polyfill";

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");

await esbuild.build({
  entryPoints: ["main.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2020",
  minify: true,
  outfile: "dist/app.js",
  define: { global: "globalThis", "process.env.NODE_ENV": '"production"' },
  plugins: [
    nodeModulesPolyfillPlugin({
      globals: { Buffer: true, process: true },
      fallback: "empty"
    })
  ],
  logLevel: "info"
});

fs.copyFileSync("index.html", "dist/index.html");
console.log("Тайёр: dist/");
