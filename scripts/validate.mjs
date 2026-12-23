import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const base = process.argv[3] ? resolve(process.argv[3]) : null;
const errors = [];
const warnings = [];

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;
const HASH = /^[0-9a-f]{64}$/;
const APPS = ["money"];
const LIMITS = { "manifest.json": 4096, "main.js": 1024 * 1024, "styles.css": 200 * 1024 };
const SUSPICIOUS = [
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "document.cookie",
  "fetch(",
  "XMLHttpRequest",
  "WebSocket",
  "sendBeacon",
  "eval(",
  "new Function",
  "import(",
  "innerHTML",
  "Authorization",
];

function read(dir, name, fallback) {
  const path = join(dir, name);
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    errors.push(`${name}: ${error.message}`);
    return fallback;
  }
}

const plugins = read(root, "community-plugins.json", []);
const versions = read(root, "community-plugin-versions.json", {});
for (const name of ["community-plugins-removed.json", "community-plugin-blocklist.json"]) {
  const entries = read(root, name, null);
  if (!Array.isArray(entries)) errors.push(`${name}: phải là mảng`);
  else for (const e of entries) if (!ID.test(e?.id ?? "") || !e.reason) errors.push(`${name}: mỗi mục cần id và reason`);
}

const seen = new Set();
for (const plugin of plugins) {
  const at = `community-plugins.json: ${plugin?.id}`;
  if (!ID.test(plugin?.id ?? "") || plugin.id.endsWith("plugin")) errors.push(`${at}: id không hợp lệ`);
  if (seen.has(plugin.id)) errors.push(`${at}: trùng id`);
  seen.add(plugin.id);
  for (const field of ["name", "author", "description"]) if (!plugin[field]) errors.push(`${at}: thiếu ${field}`);
  if (!REPO.test(plugin.repo ?? "")) errors.push(`${at}: repo phải dạng owner/name`);
  if (!Array.isArray(plugin.apps) || !plugin.apps.length || plugin.apps.some((a) => !APPS.includes(a))) {
    errors.push(`${at}: apps không hợp lệ`);
  }
  if (!versions[plugin.id]?.length) errors.push(`${at}: chưa có phiên bản đã ghim`);
}

const before = base ? read(base, "community-plugin-versions.json", {}) : {};
const previousPlugins = base ? read(base, "community-plugins.json", []) : [];
for (const old of previousPlugins) {
  const now = plugins.find((p) => p.id === old.id);
  if (now && now.repo !== old.repo) warnings.push(`${old.id}: đổi repo từ ${old.repo} sang ${now.repo}`);
}

for (const [id, pins] of Object.entries(versions)) {
  const plugin = plugins.find((p) => p.id === id);
  if (!plugin) {
    errors.push(`community-plugin-versions.json: ${id} không có trong danh mục`);
    continue;
  }
  for (const pin of pins) {
    const at = `${id}@${pin?.version}`;
    if (!VERSION.test(pin?.version ?? "") || !VERSION.test(pin.minAppVersion ?? "")) {
      errors.push(`${at}: version/minAppVersion không hợp lệ`);
      continue;
    }
    if (!pin.files?.["manifest.json"] || !pin.files?.["main.js"]) errors.push(`${at}: thiếu hash`);
    for (const [file, hash] of Object.entries(pin.files ?? {})) {
      if (!(file in LIMITS) || !HASH.test(hash)) errors.push(`${at}: hash ${file} không hợp lệ`);
    }
    const old = before[id]?.find((p) => p.version === pin.version);
    if (old) {
      if (JSON.stringify(old.files) !== JSON.stringify(pin.files) || old.tag !== pin.tag) {
        errors.push(`${at}: không được sửa bản đã ghim`);
      }
      if (!process.env.VERIFY_ALL) continue;
    }
    await checkRelease(plugin, pin, at);
  }
}

async function checkRelease(plugin, pin, at) {
  const tag = pin.tag ?? pin.version;
  for (const [file, hash] of Object.entries(pin.files ?? {})) {
    if (!(file in LIMITS)) continue;
    const url = `https://github.com/${plugin.repo}/releases/download/${encodeURIComponent(tag)}/${file}`;
    const response = await fetch(url);
    if (!response.ok) {
      errors.push(`${at}: không tải được ${url} (${response.status})`);
      continue;
    }
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > LIMITS[file]) errors.push(`${at}: ${file} quá ${LIMITS[file]} byte`);
    if (createHash("sha256").update(body).digest("hex") !== hash) errors.push(`${at}: hash ${file} không khớp`);
    if (file === "manifest.json") checkManifest(plugin, pin, body.toString("utf8"), at);
    if (file === "main.js") {
      const source = body.toString("utf8");
      for (const needle of SUSPICIOUS) if (source.includes(needle)) warnings.push(`${at}: main.js dùng ${needle}`);
      if (source.split("\n").some((line) => line.length > 5000)) warnings.push(`${at}: main.js có dòng rất dài`);
    }
  }
}

function checkManifest(plugin, pin, source, at) {
  let manifest;
  try {
    manifest = JSON.parse(source);
  } catch {
    errors.push(`${at}: manifest.json không đọc được`);
    return;
  }
  if (manifest.id !== plugin.id) errors.push(`${at}: manifest id khác danh mục`);
  if (manifest.version !== pin.version) errors.push(`${at}: manifest version khác bản ghim`);
  if (manifest.minAppVersion !== pin.minAppVersion) errors.push(`${at}: minAppVersion khác bản ghim`);
  for (const field of ["name", "author", "description"]) if (!manifest[field]) errors.push(`${at}: manifest thiếu ${field}`);
  for (const app of plugin.apps ?? []) if (!manifest.apps?.includes(app)) errors.push(`${at}: manifest không khai app ${app}`);
}

for (const warning of warnings) console.log(`::warning::${warning}`);
for (const error of errors) console.log(`::error::${error}`);
console.log(`${errors.length} lỗi, ${warnings.length} cảnh báo`);
process.exit(errors.length ? 1 : 0);
