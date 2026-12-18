const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");

function assert(name, condition) {
  if (!condition) throw new Error("FAIL: " + name);
  console.log("ok - " + name);
}

assert("FAQ removed", !/>\s*FAQ\s*</i.test(html));
assert("FAQ questions removed", !/Is it really generated in my browser\?/.test(html));
assert("old tagline removed", !/Graph, dot grid, lined, and handwriting paper\. Runs in your browser\./i.test(html));
assert("old footer copy removed", !/free, static, and private\./i.test(html));
assert("minimal eyebrow present", /LOCAL \/ MM \/ PDF/.test(html));
assert("soft radial background removed", !/radial-gradient/.test(css));
assert("flat background applied", /background:\s*var\(--bg\)/.test(css));

console.log("ALL_SOURCE_TESTS_PASSED");
