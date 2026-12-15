import * as esbuild from "esbuild";
import fs from "node:fs";
import { builtinModules } from "node:module";

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");
fs.writeFileSync("shim.tmp.js", 'import { Buffer } from "buffer"; export { Buffer };');

const keep = new Set(["buffer", "events"]);
const stubNode = {
  name: "stub-node",
  setup(b) {
    const names = builtinModules.map(m => m.replace(/^node:/, ""));
    b.onResolve({ filter: /.*/ }, args => {
      const n = args.path.replace(/^node:/, "").split("/")[0];
      if (names.includes(n) && !keep.has(n)) return { path: args.path, namespace: "stub" };
    });
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "module.exports = {};", loader: "js" }));
  }
};

await esbuild.build({
  entryPoints: ["main.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2020",
  minify: true,
  outfile: "dist/app.js",
  inject: ["shim.tmp.js"],
  define: { global: "globalThis", "process.env.NODE_ENV": '"production"' },
  plugins: [stubNode],
  logLevel: "info"
});

fs.copyFileSync("index.html", "dist/index.html");
fs.rmSync("shim.tmp.js");
console.log("Тайёр: dist/");
