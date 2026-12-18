# Printable Paper Generator (MVP)

Static web app that generates printable paper (graph, dot grid, lined, handwriting) and exports a real-size PDF. Everything runs locally in the browser: no backend, no database, no uploads.

## Features

- Paper types: graph, dot grid, ruled, handwriting
- Grid sizing for graph and dot paper: by millimeter size or by exact square count (wide × tall)
- Page sizes: A4 and US Letter, portrait or landscape
- Custom margins, line thickness, and color (mm)
- Live `<canvas>` preview with fit and fixed zoom levels, using the same drawing logic as the PDF
- PDF download (1 page, real size) and print action
- Responsive desktop/mobile layout
- Static SEO basics: title, description, Open Graph, canonical, `robots.txt`, `sitemap.xml`

## Run locally

Open `index.html` directly, or serve the folder with a static server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Tests

The project is static, so tests are dependency-free browser/Node checks.

### Unit checks

From the repository root, evaluate the scripts in Node and assert defaults, validation, drawing calls, and PDF page sizes:

```powershell
node -e "const fs=require('fs'),vm=require('vm');global.window=global;vm.runInThisContext(fs.readFileSync('presets.js','utf8'));vm.runInThisContext(fs.readFileSync('render.js','utf8'));const P=PaperPresets,R=PaperRender;const s=P.getDefaults('graph');const calls={line:0,dot:0,clear:0};const r={clear(){calls.clear++},line(){calls.line++},dot(){calls.dot++}};R.drawPaper(r,s);if(!calls.clear||!calls.line)throw Error('draw failed');const {jsPDF}=require('./vendor/jspdf.umd.min.js');const pdf=R.renderToPdf(s,jsPDF).output();if(!/MediaBox/.test(pdf))throw Error('bad pdf');console.log('unit checks passed')"
```

### Browser smoke test

Open `tests/browser-smoke.html` directly or serve the repository and open it. It checks script loading, canvas rendering, live UI updates, validation messages, grid-by-count controls, handwriting controls, zoom, and the A4 PDF MediaBox in Edge/Chrome. The test page is self-contained, so it does not need an iframe or a server.

### Source checks

Run `node tests/source-check.js` to verify the current design constraints (FAQ removed, old marketing copy removed, warm flat background, serif headings, radio-based page controls, square-count controls). Run `node tests/grid-layout.js` to verify complete square grid cells without edge gaps or slivers, including the exact wide × tall square-count mode and its validation.

## Files

- `index.html` — UI and indexable content
- `styles.css` — layout and responsive styles
- `app.js` — state, validation, events, orchestration
- `render.js` — shared drawing logic for canvas and PDF
- `presets.js` — page sizes, defaults, validation, filename
- `vendor/jspdf.umd.min.js` — vendored jsPDF 2.5.1 for offline/static use
- `tests/browser-smoke.html` — dependency-free browser smoke test
- `tests/source-check.js` — checks the minimal design constraints
- `tests/grid-layout.js` — checks complete, square, closed grid cells at non-divisible sizes

Grid layouts fit a whole number of square cells inside the usable area and center the resulting closed grid. In square-count mode the grid uses exactly the requested number of columns and rows, keeps cells square, and scales the cell size to fit. This avoids open cells at the right/bottom edges and thin sliver cells when spacing does not divide the area evenly.

## Design

The interface uses a warm paper-and-ink palette, serif headings, visual paper-type cards, and segmented radio controls for page size, orientation, and grid sizing instead of the older numbered technical layout.

## Deployment

GitHub Pages is configured to serve this repository from the `main` branch root. The public URL is `https://paper-generator.github.io/printable-paper-generator/`.

