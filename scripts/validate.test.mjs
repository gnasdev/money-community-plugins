import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const validator = fileURLToPath(new URL("./validate.mjs", import.meta.url));
const APP = "money";
const scratch = [];
after(() => scratch.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const info = { name: "Demo", author: "gnas", description: "demo" };
const manifest = JSON.stringify({ id: "demo", version: "1.0.0", minAppVersion: "1.0.0", apps: [APP], ...info });
const code = "export default {}";
const sha = (text) => createHash("sha256").update(text).digest("hex");

function catalog() {
  return {
    plugins: [{ id: "demo", repo: "gnasdev/demo", apps: [APP], ...info }],
    versions: {
      demo: [{ version: "1.0.0", minAppVersion: "1.0.0", files: { "manifest.json": sha(manifest), "main.js": sha(code) } }],
    },
    removed: [],
    blocklist: [],
  };
}

function write(data) {
  const dir = mkdtempSync(join(tmpdir(), "registry-"));
  scratch.push(dir);
  const files = {
    "community-plugins.json": data.plugins,
    "community-plugin-versions.json": data.versions,
    "community-plugins-removed.json": data.removed,
    "community-plugin-blocklist.json": data.blocklist,
  };
  for (const [name, value] of Object.entries(files)) writeFileSync(join(dir, name), JSON.stringify(value));
  return dir;
}

function validate(change = () => {}, { releases = {}, env = {} } = {}) {
  const head = catalog();
  change(head);
  const served = { "gnasdev/demo": { "manifest.json": manifest, "main.js": code }, ...releases };
  const fake = `const served = ${JSON.stringify(served)};
    globalThis.fetch = async (url) => {
      const parts = new URL(url).pathname.split("/");
      const repo = parts[1] + "/" + parts[2];
      console.log("fetched " + url);
      if (served[repo] === "offline") throw Object.assign(new TypeError("fetch failed"), { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } });
      const body = served[repo]?.[parts.at(-1)];
      return new Response(body ?? "", { status: body === undefined ? 404 : 200 });
    };`;
  const preload = `data:text/javascript,${encodeURIComponent(fake)}`;
  const run = spawnSync(process.execPath, ["--import", preload, validator, write(head), write(catalog())], {
    encoding: "utf8",
    env: { ...process.env, VERIFY_ALL: "", ...env },
  });
  return { ok: run.status === 0, out: run.stdout };
}

test("an unchanged catalog passes without downloading", () => {
  const run = validate();
  assert.ok(run.ok, run.out);
  assert.doesNotMatch(run.out, /fetched/);
});

test("a merged pin cannot be edited or deleted", () => {
  assert.match(validate((d) => (d.versions.demo[0].minAppVersion = "0.9.0")).out, /không được sửa bản đã ghim/);
  const gone = validate((d) => ((d.plugins = []), (d.versions = {})));
  assert.match(gone.out, /demo@1\.0\.0: không được xoá/);
});

test("a revoked pin may be deleted", () => {
  for (const list of ["removed", "blocklist"]) {
    const run = validate((d) => ((d.plugins = []), (d.versions = {}), (d[list] = [{ id: "demo", reason: "x" }])));
    assert.ok(run.ok, run.out);
  }
});

test("a new repository must serve every pinned file", () => {
  const move = (d) => (d.plugins[0].repo = "other/demo");
  assert.match(validate(move).out, /không tải được .*other\/demo/);
  const same = validate(move, { releases: { "other/demo": { "manifest.json": manifest, "main.js": code } } });
  assert.ok(same.ok, same.out);
});

test("values the app would refuse are rejected", () => {
  const pin = (version, minAppVersion = "1.0.0") => (d) =>
    d.versions.demo.push({ ...d.versions.demo[0], version, minAppVersion });
  const cases = [
    [pin("01.0.0"), /version\/minAppVersion không hợp lệ/],
    [pin("2.0.0", "9.0.0"), /cao hơn API/],
    [pin("1.0.0"), /trùng bản ghim/],
    [(d) => (d.plugins[0].name = "n".repeat(61)), /name dài quá/],
    [(d) => (d.plugins[0].id = "a".repeat(65)), /id không hợp lệ/],
    [(d) => (d.plugins[0].readme = "../x.md"), /readme/],
    [(d) => (d.versions.demo[0].tag = "v 1"), /tag không hợp lệ/],
    [(d) => (d.blocklist = [{ id: "demo", reason: "x", versions: "1.0.0" }]), /mảng phiên bản/],
  ];
  for (const [change, message] of cases) {
    const run = validate(change);
    assert.equal(run.ok, false, run.out);
    assert.match(run.out, message);
  }
});

test("a network error is reported per file and does not stop the run", () => {
  const run = validate((d) => (d.plugins[0].name = ""), {
    releases: { "gnasdev/demo": "offline" },
    env: { VERIFY_ALL: "1" },
  });
  assert.equal(run.ok, false);
  assert.match(run.out, /manifest\.json \(UND_ERR_CONNECT_TIMEOUT\)/);
  assert.match(run.out, /main\.js \(UND_ERR_CONNECT_TIMEOUT\)/);
  assert.match(run.out, /thiếu name/);
});
