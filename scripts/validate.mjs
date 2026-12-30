import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { join, resolve } from "node:path";

setDefaultAutoSelectFamilyAttemptTimeout(5000);

const root = resolve(process.argv[2] ?? ".");
const base = process.argv[3] ? resolve(process.argv[3]) : null;
const errors = [];
const warnings = [];

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const API_VERSION = "1.0.0";
const TAG = /^[A-Za-z0-9_.-]{1,100}$/;
const README = /^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.md$/;
const MAX_ID = 64;
const TEXT = { name: 60, author: 80, description: 300 };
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

const isId = (id) => typeof id === "string" && id.length <= MAX_ID && ID.test(id);
const isVersion = (value) => typeof value === "string" && VERSION.test(value);
const newer = (a, b) => {
  const [left, right] = [a, b].map((v) => v.split(".").map(Number));
  const i = left.findIndex((part, n) => part !== right[n]);
  return i !== -1 && left[i] > right[i];
};
const canonical = (value) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v,
  );

function checkText(source, at) {
  for (const [field, max] of Object.entries(TEXT)) {
    const value = source[field];
    if (typeof value !== "string" || !value.trim()) errors.push(`${at}: thiếu ${field}`);
    else if (value.length > max) errors.push(`${at}: ${field} dài quá ${max} ký tự`);
  }
}

function list(dir, name) {
  const value = read(dir, name, []);
  if (Array.isArray(value) && value.every((e) => e && typeof e === "object")) return value;
  errors.push(`${name}: phải là mảng các object`);
  return [];
}

function pinMap(dir) {
  const value = read(dir, "community-plugin-versions.json", {});
  const ok = value && typeof value === "object" && Object.values(value).every((v) => Array.isArray(v));
  if (ok) return value;
  errors.push("community-plugin-versions.json: mỗi id phải trỏ tới một mảng");
  return {};
}

function revocations(name) {
  const entries = read(root, name, null);
  if (!Array.isArray(entries)) {
    errors.push(`${name}: phải là mảng`);
    return [];
  }
  return entries.filter((e) => {
    const versionsOk = e?.versions === undefined || (Array.isArray(e.versions) && e.versions.every(isVersion));
    if (isId(e?.id) && typeof e.reason === "string" && e.reason && versionsOk) return true;
    errors.push(`${name}: mỗi mục cần id, reason, và versions (nếu có) là mảng phiên bản`);
    return false;
  });
}

const plugins = list(root, "community-plugins.json");
const versions = pinMap(root);
const removed = revocations("community-plugins-removed.json");
const blocklist = revocations("community-plugin-blocklist.json");

const seen = new Set();
for (const plugin of plugins) {
  const at = `community-plugins.json: ${plugin.id}`;
  if (!isId(plugin.id) || plugin.id.endsWith("plugin")) errors.push(`${at}: id không hợp lệ`);
  if (seen.has(plugin.id)) errors.push(`${at}: trùng id`);
  seen.add(plugin.id);
  checkText(plugin, at);
  if (!REPO.test(plugin.repo ?? "")) errors.push(`${at}: repo phải dạng owner/name`);
  if (plugin.readme !== undefined && !README.test(plugin.readme)) errors.push(`${at}: readme phải là đường dẫn .md trong repo`);
  if (!Array.isArray(plugin.apps) || !plugin.apps.length || plugin.apps.some((a) => !APPS.includes(a))) {
    errors.push(`${at}: apps không hợp lệ`);
  }
  if (!versions[plugin.id]?.length) errors.push(`${at}: chưa có phiên bản đã ghim`);
}

const before = base ? pinMap(base) : {};
const previousPlugins = base ? list(base, "community-plugins.json") : [];
const moved = new Set();
for (const old of previousPlugins) {
  const now = plugins.find((p) => p.id === old.id);
  if (now && now.repo !== old.repo) {
    moved.add(old.id);
    warnings.push(`${old.id}: đổi repo từ ${old.repo} sang ${now.repo}, kiểm lại mọi bản ghim`);
  }
}

for (const [id, pins] of Object.entries(before)) {
  for (const { version } of pins) {
    if (versions[id]?.some((p) => p?.version === version)) continue;
    const revoked =
      removed.some((e) => e.id === id) ||
      blocklist.some((e) => e.id === id && (!e.versions || e.versions.includes(version)));
    if (!revoked) errors.push(`${id}@${version}: không được xoá bản đã ghim (cần vào danh sách gỡ hoặc chặn trước)`);
  }
}

for (const [id, pins] of Object.entries(versions)) {
  const plugin = plugins.find((p) => p.id === id);
  if (!plugin) {
    errors.push(`community-plugin-versions.json: ${id} không có trong danh mục`);
    continue;
  }
  const pinned = new Set();
  for (const pin of pins) {
    const at = `${id}@${pin?.version}`;
    if (!isVersion(pin?.version) || !isVersion(pin.minAppVersion)) {
      errors.push(`${at}: version/minAppVersion không hợp lệ`);
      continue;
    }
    if (pinned.has(pin.version)) errors.push(`${at}: trùng bản ghim`);
    pinned.add(pin.version);
    if (newer(pin.minAppVersion, API_VERSION)) errors.push(`${at}: minAppVersion cao hơn API hiện có ${API_VERSION}`);
    if (pin.tag !== undefined && !(typeof pin.tag === "string" && TAG.test(pin.tag))) errors.push(`${at}: tag không hợp lệ`);
    if (!pin.files?.["manifest.json"] || !pin.files?.["main.js"]) errors.push(`${at}: thiếu hash`);
    for (const [file, hash] of Object.entries(pin.files ?? {})) {
      if (!(file in LIMITS) || !HASH.test(hash)) errors.push(`${at}: hash ${file} không hợp lệ`);
    }
    const old = before[id]?.find((p) => p.version === pin.version);
    if (old) {
      if (canonical(old) !== canonical(pin)) errors.push(`${at}: không được sửa bản đã ghim`);
      if (!process.env.VERIFY_ALL && !moved.has(id)) continue;
    }
    await checkRelease(plugin, pin, at);
  }
}

async function download(url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (response.status >= 500 && attempt < 2) continue;
      if (!response.ok) return { failure: response.status };
      return { body: Buffer.from(await response.arrayBuffer()) };
    } catch (error) {
      if (attempt >= 2) return { failure: error.cause?.code ?? error.name };
    }
  }
}

async function checkRelease(plugin, pin, at) {
  const tag = pin.tag ?? pin.version;
  for (const [file, hash] of Object.entries(pin.files ?? {})) {
    if (!(file in LIMITS)) continue;
    const url = `https://github.com/${plugin.repo}/releases/download/${encodeURIComponent(tag)}/${file}`;
    const { body, failure } = await download(url);
    if (failure) {
      errors.push(`${at}: không tải được ${url} (${failure})`);
      continue;
    }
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
  checkText(manifest, `${at}: manifest`);
  for (const app of plugin.apps ?? []) if (!manifest.apps?.includes(app)) errors.push(`${at}: manifest không khai app ${app}`);
}

for (const warning of warnings) console.log(`::warning::${warning}`);
for (const error of errors) console.log(`::error::${error}`);
console.log(`${errors.length} lỗi, ${warnings.length} cảnh báo`);
process.exit(errors.length ? 1 : 0);
