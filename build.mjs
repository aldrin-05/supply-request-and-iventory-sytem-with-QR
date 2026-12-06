import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = (name) =>
  readFileSync(new URL(name, root), "utf8").replaceAll("\r\n", "\n");
let html = read("src/index.html");
for (const [pattern, tag, file] of [
  [/<link rel="stylesheet" href="styles.css"\s*\/?>/, "style", "styles.css"],
  [/<script src="vendor\/jsQR.js"><\/script>/, "script", "vendor/jsQR.js"],
  [/<script src="labels.js"><\/script>/, "script", "labels.js"],
  [/<script src="scanner.js"><\/script>/, "script", "scanner.js"],
  [/<script src="app.js"><\/script>/, "script", "app.js"],
]) {
  const notice =
    file === "vendor/jsQR.js"
      ? "/* jsQR 1.4.0 by Cosmo Wolfe and contributors\n" +
        read("src/vendor/LICENSE") +
        "\n*/\n"
      : "";
  const content = notice + read("src/" + file);
  if (!pattern.test(html) || content.toLowerCase().includes("</" + tag))
    throw Error("Cannot inline " + file);
  html = html.replace(
    pattern,
    () => "<" + tag + ">\n" + content + "</" + tag + ">",
  );
}
if (process.argv.includes("--check")) {
  if (read("dist/index.html") !== html)
    throw Error("Run node scripts/build.mjs to update dist");
} else {
  mkdirSync(new URL("dist/", root), { recursive: true });
  writeFileSync(new URL("dist/index.html", root), html);
}
