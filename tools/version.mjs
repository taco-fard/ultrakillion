import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFileSync(root + file, "utf8").replaceAll("\r\n", "\n");
const versioned = (file) => `${file}?v=${createHash("sha256").update(read(file)).digest("hex").slice(0, 8)}`;

const original = readFileSync(root + "index.html", "utf8");
const newline = original.includes("\r\n") ? "\r\n" : "\n";

const scripts = readdirSync(root + "js").filter((file) => file.endsWith(".js") && file !== "app.js").sort();
const imports = {
    "three": "./js/vendor/three/three.module.js",
    "three/addons/": "./js/vendor/three/",
    ...Object.fromEntries(scripts.map((file) => [`./js/${file}`, `./${versioned(`js/${file}`)}`]))
};
const map = JSON.stringify({ imports }, null, 4).replace(/^/gm, "        ");

function replace(html, pattern, text) {
    if (!pattern.test(html)) throw new Error(`index.html has no ${pattern}`);
    return html.replace(pattern, () => text);
}

let html = original.replaceAll("\r\n", "\n");
html = replace(html, /(?<=<script type="importmap">\n)[\s\S]*?(?=\n\s*<\/script>)/, map);
html = replace(html, /(?<=href=")css\/style\.css[^"]*/, versioned("css/style.css"));
html = replace(html, /(?<=src=")js\/app\.js[^"]*/, versioned("js/app.js"));
html = html.replaceAll("\n", newline);

if (html !== original) writeFileSync(root + "index.html", html);
console.log(html === original ? "Versions are up to date." : "Updated the versions in index.html.");
