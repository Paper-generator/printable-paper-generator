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

// Count mode: exact number of squares wide/tall, still square and closed.
{
  const state = P.sanitizeState({
    paperType: "graph",
    pageSize: "a4",
    orientation: "portrait",
    gridMode: "count",
    cols: 20,
    rows: 30,
    spacing: 5,
    lineWidth: 0.2,
    color: "#000000",
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
  });
  assert("count mode keeps chosen grid mode", state.gridMode === "count");
  const lines = collectLines(state);
  const vertical = lines.filter((l) => l.x1 === l.x2);
  const horizontal = lines.filter((l) => l.y1 === l.y2);
  const xs = [...new Set(vertical.map((l) => round(l.x1)))].sort((a, b) => a - b);
  const ys = [...new Set(horizontal.map((l) => round(l.y1)))].sort((a, b) => a - b);
  assert("count graph has 20 columns and 30 rows", xs.length === 21 && ys.length === 31);
  const xSteps = xs.slice(1).map((x, i) => round(x - xs[i]));
  const ySteps = ys.slice(1).map((y, i) => round(y - ys[i]));
  const allSteps = xSteps.concat(ySteps);
  assert("count graph cells are square and equal", Math.max(...allSteps) - Math.min(...allSteps) < 0.001);
  assert("count graph is complete from edge to edge", Math.abs((xs[xs.length - 1] - xs[0]) - (ys[ys.length - 1] - ys[0]) * (20 / 30)) < 0.01 && vertical.every((l) => round(l.y1) === ys[0] && round(l.y2) === ys[ys.length - 1]) && horizontal.every((l) => round(l.x1) === xs[0] && round(l.x2) === xs[xs.length - 1]));
  assert("count graph stays inside margins", xs[0] >= 10 - 0.0001 && xs[xs.length - 1] <= 200 + 0.0001 && ys[0] >= 10 - 0.0001 && ys[ys.length - 1] <= 287 + 0.0001);
  assert("count grid is centered horizontally", Math.abs((xs[0] + xs[xs.length - 1]) / 2 - 105) < 0.001);
  assert("count grid is centered vertically", Math.abs((ys[0] + ys[ys.length - 1]) / 2 - 148.5) < 0.001);
  assert("count filename uses cols x rows", P.makeFilename(state) === "graph-a4-portrait-20x30.pdf");
}

// Count mode for dot grids uses the same exact count and square layout.
{
  const state = P.sanitizeState({
    paperType: "dot",
    pageSize: "a4",
    orientation: "landscape",
    gridMode: "count",
    cols: 24,
    rows: 16,
    spacing: 5,
    lineWidth: 0.3,
    color: "#b5b5b5",
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
  });
  const dots = collectDots(state);
  const xs = [...new Set(dots.map((d) => round(d.x)))];
  const ys = [...new Set(dots.map((d) => round(d.y)))];
  assert("count dots have 25 x positions and 17 y positions", xs.length === 25 && ys.length === 17 && dots.length === 25 * 17);
  assert("count dots stay inside landscape A4 margins", Math.min(...xs) >= 10 - 0.0001 && Math.max(...xs) <= 287 + 0.0001 && Math.min(...ys) >= 10 - 0.0001 && Math.max(...ys) <= 200 + 0.0001);
  assert("count dot filename uses cols x rows", P.makeFilename(state) === "dot-a4-landscape-24x16.pdf");
}

// Validation: count mode validates square counts instead of spacing.
{
  const bad = P.validateState({
    paperType: "graph",
    gridMode: "count",
    pageSize: "a4",
    orientation: "portrait",
    cols: 0,
    rows: 12.5,
    spacing: 5,
    lineWidth: 0.2,
    color: "#000000",
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
  });
  assert("invalid square counts are rejected", !bad.ok && !!bad.errors.cols && !!bad.errors.rows);
  const good = P.validateState(P.sanitizeState({
    paperType: "graph",
    gridMode: "count",
    pageSize: "a4",
    orientation: "portrait",
    cols: 30,
    rows: 40,
    spacing: 0,
    lineWidth: 0.2,
    color: "#000000",
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
  }));
  assert("spacing is ignored when count mode is valid", good.ok);
  const clamped = P.sanitizeState({ paperType: "graph", gridMode: "count", cols: 9999, rows: -4, pageSize: "a4", orientation: "portrait", spacing: 5, lineWidth: 0.2, color: "#000000", margin: { top: 10, right: 10, bottom: 10, left: 10 } });
  assert("square counts are clamped", clamped.cols === 200 && clamped.rows === 1);
  const forced = P.sanitizeState({ paperType: "lined", gridMode: "count", cols: 20, rows: 30, pageSize: "a4", orientation: "portrait", spacing: 7, lineWidth: 0.2, color: "#000000", margin: { top: 10, right: 10, bottom: 10, left: 10 } });
  assert("count mode falls back to spacing for ruled paper", forced.gridMode === "spacing");
}

console.log("ALL_GRID_LAYOUT_TESTS_PASSED");
