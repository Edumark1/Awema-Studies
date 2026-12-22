// Embeds public/catalog.json into public/index.html so services always display.
// Run after editing catalog.json:  node tools/sync-catalog.mjs   (Netlify also runs it on every deploy)
import { readFileSync, writeFileSync } from "node:fs";
const cat = JSON.stringify(JSON.parse(readFileSync("public/catalog.json", "utf8"))).replace(/</g, "\\u003c");
let html = readFileSync("public/index.html", "utf8");
const re = /<!--CATALOG-->[\s\S]*?<!--\/CATALOG-->/;
if (!re.test(html)) throw new Error("CATALOG markers not found in index.html");
html = html.replace(re, () => `<!--CATALOG--><script type="application/json" id="catalog-data">${cat}</script><!--/CATALOG-->`);
writeFileSync("public/index.html", html);
console.log("Catalog embedded:", cat.length, "bytes");
