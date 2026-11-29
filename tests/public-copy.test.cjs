const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const { join, resolve, extname } = require("node:path");
const { spawnSync } = require("node:child_process");

const root = resolve(__dirname, "..");
const read = name => readFileSync(join(root, name), "utf8");
const redirects = JSON.parse(read("vercel.json")).routes
  .filter(route => route.headers?.Location && route.status >= 300 && route.status < 400)
  .map(route => new RegExp(route.src));
const excluded = new Set(["node_modules", "package.json", "package-lock.json", "vercel.json"]);
for (const line of read(".vercelignore").split(/\r?\n/)) {
  if (/^\/[\w./-]+$/.test(line)) excluded.add(line.replace(/^\/|\/$/g, ""));
}
// Scan source that can ship, including metadata, browser strings and member templates.
const copyExtensions = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".xml", ".txt", ".webmanifest", ".pdf"]);

function* publicFiles(dir = "") {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const name = dir ? dir + "/" + entry.name : entry.name;
    if (entry.name.startsWith(".") || excluded.has(name)) continue;
    if (entry.isDirectory()) {
      yield* publicFiles(name);
    } else if (entry.isFile() && copyExtensions.has(extname(name))
               && !redirects.some(pattern => pattern.test("/" + name))) {
      yield name;
    }
  }
}

const rules = [
  ["em dash", /\u2014|&(?:amp;)*(?:mdash;|#0*(?:8212|151)(?!\d);?|#x0*(?:2014|97)(?![\da-f]);?)|\\u(?:2014|\{0*2014\})|\\(?:002014|0?2014(?![\da-f]))/i],
  ["drafting text or raw citation", /(?:\uE200[a-z_]+\uE202|:contentReference\[oaicite:|\bturn\d+(?:search|view|news)\d+\b|【\d+(?:[^】\n]{0,48})†[^】\n]+】|\bas an AI language model\b|\[insert (?:headline|copy|brand name|product name)(?: here)?\])/i]
];

function violations(name, text) {
  const findings = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    for (const [reason, pattern] of rules) {
      if (pattern.test(lines[i])) findings.push(name + ":" + (i + 1) + " " + reason);
    }
  }
  return findings;
}

test("public copy rules recognise encoded punctuation and exposed drafting remnants", () => {
  for (const sample of ["x\u2014y", "&mdash;", "&#8212;", "&#x2014;", "&#151;", "&#x97;", "&amp;mdash;",
    "\\u2014", "\\u{2014}", "\\002014", ":contentReference[oaicite:0]", "\uE200cite\uE202turn0search3", "[insert headline here]"]) {
    assert.ok(violations("fixture", sample).length, sample);
  }
  for (const sample of ["Jiu-Jitsu", "ages 8\u201312", "Toa (warrior)", "AI tools", "As an athlete", "&#82120;", "&#x20140;"]) {
    assert.deepEqual(violations("fixture", sample), []);
  }
});

test("served pages, metadata, code and assets meet the public copy standard", () => {
  const findings = [];
  for (const name of publicFiles()) {
    if (!name.endsWith(".pdf")) findings.push(...violations(name, read(name)));
  }
  assert.equal(findings.length, 0, findings.join("\n"));
});

test("downloadable PDF text and properties meet the public copy standard", t => {
  const reader = spawnSync("pdftotext", ["-v"]);
  if (reader.error?.code === "ENOENT" && !process.env.CI) {
    return t.skip("Install Poppler to check PDF text locally. CI installs it automatically.");
  }
  assert.equal(reader.status, 0, "Install Poppler to check PDF text");
  const findings = [];
  for (const name of publicFiles()) {
    if (!name.endsWith(".pdf")) continue;
    const file = join(root, name);
    const readers = [
      ["pdftotext", ["-enc", "UTF-8", file, "-"]],
      ["pdfinfo", ["-enc", "UTF-8", file]],
      ["pdfinfo", ["-meta", file]]
    ];
    for (const [tool, args] of readers) {
      const pdf = spawnSync(tool, args, { encoding: "utf8" });
      assert.equal(pdf.status, 0, name + " could not be read: " + (pdf.error?.message || pdf.stderr));
      findings.push(...violations(name, pdf.stdout));
    }
  }
  assert.equal(findings.length, 0, findings.join("\n"));
});
