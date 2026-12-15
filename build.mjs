import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { builtinModules } from "node:module";

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");
fs.writeFileSync("shim.tmp.js", 'import { Buffer } from "buffer"; export { Buffer };');

const keep = new Set(["buffer", "events", "crypto"]);

const stubs = {
  util: `
    const inspect = function () { return ""; };
    inspect.custom = Symbol.for("nodejs.util.inspect.custom");
    module.exports = {
      inspect,
      promisify: function (f) { return f; },
      inherits: function () {},
      deprecate: function (f) { return f; },
      format: function () { return Array.prototype.join.call(arguments, " "); },
      TextEncoder: globalThis.TextEncoder,
      TextDecoder: globalThis.TextDecoder
    };`,
  path: `
    module.exports = {
      join: function () { return Array.prototype.join.call(arguments, "/"); },
      resolve: function () { return Array.prototype.join.call(arguments, "/"); },
      sep: "/"
    };`,
  os: `module.exports = { platform: function () { return "browser"; }, type: function () { return "Browser"; }, release: function () { return ""; } };`
};

const stubNode = {
  name: "stub-node",
  setup(b) {
    const names = builtinModules.map(m => m.replace(/^node:/, ""));
    b.onResolve({ filter: /.*/ }, args => {
      const n = args.path.replace(/^node:/, "").split("/")[0];
      if (names.includes(n) && !keep.has(n)) return { path: n, namespace: "stub" };
    });
    b.onLoad({ filter: /.*/, namespace: "stub" }, args => ({
      contents: stubs[args.path] || "module.exports = {};",
      loader: "js"
    }));
  }
};

const cryptoShim = path.resolve("crypto-shim.js");

await esbuild.build({
  entryPoints: ["main.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2020",
  minify: true,
  outfile: "dist/app.js",
  inject: ["shim.tmp.js"],
  alias: { crypto: cryptoShim, "node:crypto": cryptoShim },
  define: { global: "globalThis", "process.env.NODE_ENV": '"production"' },
  plugins: [stubNode],
  logLevel: "info"
});

fs.copyFileSync("index.html", "dist/index.html");
fs.rmSync("shim.tmp.js");
console.log("Тайёр: dist/");
