const fs = require("node:fs");
const esbuild = require("esbuild");
const js = esbuild.buildSync({
  entryPoints: ["game.js"],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text;
const html = fs.readFileSync("shell.html", "utf8").replace("/*JS*/", () => js);
fs.writeFileSync("index.html", html);


