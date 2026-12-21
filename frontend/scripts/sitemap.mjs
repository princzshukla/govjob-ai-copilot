/** Generate sitemap.xml from the manifest written by prerender.mjs. */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSitemapXml, todayIST } from "./lib/route-utils.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = join(ROOT, "dist");

const { site, routes } = JSON.parse(await readFile(join(DIST, ".routes.json"), "utf8"));
const { xml, count } = buildSitemapXml(site, routes, todayIST());

await writeFile(join(DIST, "sitemap.xml"), xml, "utf8");
console.log(`sitemap.xml written with ${count} URLs`);
