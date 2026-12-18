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
assert("old numbered kickers removed", !/0[12]\s*\/\s*(Setup|Output)/.test(html));
assert("old mono header meta removed", !/LOCAL \/ MM \/ PDF/.test(html));
const bodyRule = (/body\s*\{[^}]*\}/.exec(css) || [""])[0];
assert("page background has no gradient", !/gradient\(/.test(bodyRule));
assert("flat background applied", /background:\s*var\(--bg\)/.test(bodyRule));
assert("serif display type is defined", /--serif:/.test(css));
assert("page size uses segmented radios", /name="pageSize"/.test(html) && /class="segment"/.test(html));
assert("paper type uses visual cards", /class="type-card"/.test(html));
assert("grid sizing mode control present", /name="gridMode"/.test(html));
assert("square count inputs present", /id="cols"/.test(html) && /id="rows"/.test(html));

console.log("ALL_SOURCE_TESTS_PASSED");
