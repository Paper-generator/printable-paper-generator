const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
global.window = global;
vm.runInThisContext(fs.readFileSync(path.join(root, "presets.js"), "utf8"), { filename: "presets.js" });
vm.runInThisContext(fs.readFileSync(path.join(root, "render.js"), "utf8"), { filename: "render.js" });

const P = global.PaperPresets;
const R = global.PaperRender;

function assert(name, condition) {
  if (!condition) throw new Error("FAIL: " + name);
  console.log("ok - " + name);
}

function round(n) {
  return Math.round(n * 10000) / 10000;
}

function makeState(paperType, spacing, pageSize, orientation, margin) {
  return P.sanitizeState({
    paperType,
    pageSize: pageSize || "a4",
    orientation: orientation || "portrait",
    spacing,
    lineWidth: 0.2,
    color: "#000000",
    margin: margin || { top: 10, right: 10, bottom: 10, left: 10 },
  });
}

function collectLines(state) {
  const lines = [];
  R.drawPaper(
    {
      clear() {},
      line(x1, y1, x2, y2, opts) {
        lines.push({ x1, y1, x2, y2, opts });
      },
      dot() {},
    },
    state
  );
  return lines;
}

function collectDots(state) {
  const dots = [];
  R.drawPaper(
    {
      clear() {},
      line() {},
      dot(x, y, r, opts) {
        dots.push({ x, y, r, opts });
      },
    },
    state
  );
  return dots;
}

// Non-divisible spacing: grid must remain a closed rectangle with complete cells.
{
  const state = makeState("graph", 7, "a4", "portrait", { top: 10, right: 10, bottom: 10, left: 10 });
  const lines = collectLines(state);
  const vertical = lines.filter((l) => l.x1 === l.x2);
  const horizontal = lines.filter((l) => l.y1 === l.y2);
  const xs = [...new Set(vertical.map((l) => round(l.x1)))].sort((a, b) => a - b);
  const ys = [...new Set(horizontal.map((l) => round(l.y1)))].sort((a, b) => a - b);

  assert("graph has 27 columns and 39 rows", xs.length === 28 && ys.length === 40);
  assert("vertical lines share exact top/bottom bounds", vertical.every((l) => round(l.y1) === ys[0] && round(l.y2) === ys[ys.length - 1]));
  assert("horizontal lines share exact left/right bounds", horizontal.every((l) => round(l.x1) === xs[0] && round(l.x2) === xs[xs.length - 1]));

  const xSteps = xs.slice(1).map((x, i) => round(x - xs[i]));
  const ySteps = ys.slice(1).map((y, i) => round(y - ys[i]));
  const allSteps = xSteps.concat(ySteps);
  assert("all cells have the same square width/height", Math.max(...allSteps) - Math.min(...allSteps) < 0.001);
  assert("outer x boundaries close", xs[0] >= 10 - 0.0001 && xs[xs.length - 1] <= 200 + 0.0001);
  assert("outer y boundaries close", ys[0] >= 10 - 0.0001 && ys[ys.length - 1] <= 287 + 0.0001);
}

// Dot grid uses the same closed, complete layout.
{
  const state = makeState("dot", 7, "a4", "portrait", { top: 10, right: 10, bottom: 10, left: 10 });
  const dots = collectDots(state);
  const xs = [...new Set(dots.map((d) => round(d.x)))].sort((a, b) => a - b);
  const ys = [...new Set(dots.map((d) => round(d.y)))].sort((a, b) => a - b);
  assert("dot grid has 28 x positions and 40 y positions", xs.length === 28 && ys.length === 40);
  assert("dot grid includes all four outer corners", xs.length > 1 && ys.length > 1 && dots.some((d) => round(d.x) === xs[0] && round(d.y) === ys[0]) && dots.some((d) => round(d.x) === xs[xs.length - 1] && round(d.y) === ys[ys.length - 1]));
}

// Lined layout fills the usable height from top margin to bottom margin.
{
  const state = makeState("lined", 7, "a4", "portrait", { top: 10, right: 10, bottom: 10, left: 10 });
  const lines = collectLines(state);
  const ys = [...new Set(lines.map((l) => round(l.y1)))].sort((a, b) => a - b);
  assert("lined lines span first to last row line", ys.length === 40 && round(ys[0]) === 10 && round(ys[ys.length - 1]) === 287);
  const linedSteps = ys.slice(1).map((y, i) => y - ys[i]);
  assert("lined lines have equal spacing", Math.max(...linedSteps) - Math.min(...linedSteps) < 0.001);
}

console.log("ALL_GRID_LAYOUT_TESTS_PASSED");
