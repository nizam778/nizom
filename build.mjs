
import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { builtinModules } from "node:module";

// Тоза кардани dist
fs.rmSync("dist", {
  recursive: true,
  force: true
});

fs.mkdirSync("dist", {
  recursive: true
});

// Вақти build файлҳо бояд вуҷуд дошта бошанд
const requiredFiles = [
  "index.html",
  "app.js",
  "main.js",
  "crypto-shim.js"
];

for (const file of requiredFiles) {
  if (!fs.existsSync(file)) {
    throw new Error(`Файл ёфт нашуд: ${file}`);
  }
}

// Buffer shim
fs.writeFileSync(
  "shim.tmp.js",
  'import { Buffer } from "buffer"; export { Buffer };'
);

const keep = new Set([
  "buffer",
  "events",
  "crypto"
]);

// Node.js stubs
const stubs = {
  util: `
    const inspect = function () { return ""; };
    inspect.custom = Symbol.for("nodejs.util.inspect.custom");

    module.exports = {
      inspect,
      promisify: function (f) { return f; },
      inherits: function () {},
      deprecate: function (f) { return f; },
      format: function () {
        return Array.prototype.join.call(arguments, " ");
      },
      TextEncoder: globalThis.TextEncoder,
      TextDecoder: globalThis.TextDecoder
    };
  `,

  path: `
    module.exports = {
      join: function () {
        return Array.prototype.join.call(arguments, "/");
      },
      resolve: function () {
        return Array.prototype.join.call(arguments, "/");
      },
      sep: "/"
    };
  `,

  os: `
    module.exports = {
      platform: function () { return "browser"; },
      type: function () { return "Browser"; },
      release: function () { return ""; }
    };
  `
};

// Plugin барои Node.js modules
const stubNode = {
  name: "stub-node",

  setup(build) {
    const names = builtinModules.map(
      m => m.replace(/^node:/, "")
    );

    build.onResolve(
      { filter: /.*/ },
      args => {
        const name = args.path
          .replace(/^node:/, "")
          .split("/")[0];

        if (names.includes(name) && !keep.has(name)) {
          return {
            path: name,
            namespace: "stub"
          };
        }
      }
    );

    build.onLoad(
      { filter: /.*/, namespace: "stub" },
      args => ({
        contents:
          stubs[args.path] ||
          "module.exports = {};",
        loader: "js"
      })
    );
  }
};

const cryptoShim = path.resolve("crypto-shim.js");

// Build main.js
await esbuild.build({
  entryPoints: ["main.js"],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2020",
  minify: true,
  outfile: "dist/main.bundle.js",
  inject: ["shim.tmp.js"],
  alias: {
    crypto: cryptoShim,
    "node:crypto": cryptoShim
  },
  define: {
    global: "globalThis",
    "process.env.NODE_ENV": '"production"'
  },
  plugins: [stubNode],
  logLevel: "info"
});

// Нусхабардории файлҳои веб
fs.copyFileSync(
  "index.html",
  "dist/index.html"
);

fs.copyFileSync(
  "app.js",
  "dist/app.js"
);

// Нест кардани файли муваққатӣ
fs.rmSync("shim.tmp.js", {
  force: true
});

console.log("✅ MY TELEGRAM 3.0 BUILD COMPLETE");
console.log("📁 Файлҳо дар dist/ ҷойгир шуданд");
