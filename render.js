(function (root) {
  function getPageDimensions(state) {
    return root.PaperPresets.getPageDimensions(state);
  }

  function hexToRgbNormalized(hex) {
    const v = hex.replace("#", "");
    const n = parseInt(v, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return [r / 255, g / 255, b / 255];
  }

  function createCanvasRenderer(ctx, scale) {
    return {
      kind: "canvas",
      clear: function (width, height) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.restore();

        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width * scale, height * scale);
        ctx.restore();
      },
      line: function (x1, y1, x2, y2, opts) {
        opts = opts || {};
        const width = opts.width != null ? opts.width : 0.2;
        const color = opts.color || "#cccccc";
        const dash = opts.dash || [];
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.5, width * scale);
        ctx.setLineDash(dash.map(function (d) { return d * scale; }));
        ctx.beginPath();
        ctx.moveTo(x1 * scale, y1 * scale);
        ctx.lineTo(x2 * scale, y2 * scale);
        ctx.stroke();
        ctx.restore();
      },
      dot: function (x, y, r, opts) {
        opts = opts || {};
        const color = opts.color || "#999999";
        ctx.save();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x * scale, y * scale, Math.max(0.5, r * scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    };
  }

  function createPdfRenderer(doc) {
    return {
      kind: "pdf",
      clear: function () {},
      line: function (x1, y1, x2, y2, opts) {
        opts = opts || {};
        const width = opts.width != null ? opts.width : 0.2;
        const color = opts.color || "#cccccc";
        const dash = opts.dash || [];
        const rgb = hexToRgbNormalized(color);
        doc.setDrawColor(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255);
        doc.setLineWidth(width);
        if (dash && dash.length > 0) {
          const pattern = dash.length === 1 ? [dash[0], dash[0]] : [dash[0], dash[1]];
          if (typeof doc.setLineDashPattern === "function") {
            doc.setLineDashPattern(pattern, 0);
          } else if (typeof doc.setLineDash === "function") {
            doc.setLineDash(pattern, 0);
          }
        } else {
          if (typeof doc.setLineDashPattern === "function") {
            doc.setLineDashPattern([], 0);
          } else if (typeof doc.setLineDash === "function") {
            doc.setLineDash([], 0);
          }
        }
        doc.line(x1, y1, x2, y2);
        if (typeof doc.setLineDashPattern === "function") {
          doc.setLineDashPattern([], 0);
        } else if (typeof doc.setLineDash === "function") {
          doc.setLineDash([], 0);
        }
      },
      dot: function (x, y, r, opts) {
        opts = opts || {};
        const color = opts.color || "#999999";
        const rgb = hexToRgbNormalized(color);
        doc.setFillColor(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255);
        doc.setDrawColor(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255);
        doc.circle(x, y, r, "F");
      },
    };
  }

  function getArea(state, pageW, pageH) {
    const m = state.margin;
    return {
      left: m.left,
      right: pageW - m.right,
      top: m.top,
      bottom: pageH - m.bottom,
      width: pageW - m.left - m.right,
      height: pageH - m.top - m.bottom,
    };
  }

  function getGridMetrics(area, state) {
    const countMode = state.gridMode === "count" && root.PaperPresets.supportsCountMode(state.paperType);
    let cols;
    let rows;
    if (countMode) {
      cols = Math.max(1, Math.round(Number(state.cols) || 1));
      rows = Math.max(1, Math.round(Number(state.rows) || 1));
    } else {
      const safeSpacing = Math.max(0.1, Number(state.spacing) || 5);
      cols = Math.max(1, Math.floor((area.width + 1e-6) / safeSpacing));
      rows = Math.max(1, Math.floor((area.height + 1e-6) / safeSpacing));
    }
    // Use one square cell size that fits both axes, then center the complete grid
    // inside the usable area. This keeps every outer cell closed (no slivers).
    const cell = Math.min(area.width / cols, area.height / rows);
    const gridW = cell * cols;
    const gridH = cell * rows;
    return {
      cols: cols,
      rows: rows,
      cell: cell,
      x0: area.left + (area.width - gridW) / 2,
      y0: area.top + (area.height - gridH) / 2,
      x1: area.left + (area.width + gridW) / 2,
      y1: area.top + (area.height + gridH) / 2,
    };
  }

  function getLayoutInfo(state) {
    const dims = getPageDimensions(state);
    const area = getArea(state, dims.width, dims.height);
    const grid = getGridMetrics(area, state);
    return {
      cols: grid.cols,
      rows: grid.rows,
      cell: grid.cell,
      width: grid.x1 - grid.x0,
      height: grid.y1 - grid.y0,
    };
  }

  function drawGraph(renderer, state, pageW, pageH) {
    const area = getArea(state, pageW, pageH);
    const opts = { width: Number(state.lineWidth), color: state.color };
    if (area.width < 0 || area.height < 0) return;

    const grid = getGridMetrics(area, state);
    for (let i = 0; i <= grid.cols; i++) {
      const x = grid.x0 + i * grid.cell;
      renderer.line(x, grid.y0, x, grid.y1, opts);
    }
    for (let j = 0; j <= grid.rows; j++) {
      const y = grid.y0 + j * grid.cell;
      renderer.line(grid.x0, y, grid.x1, y, opts);
    }
  }

  function drawDots(renderer, state, pageW, pageH) {
    const area = getArea(state, pageW, pageH);
    const r = Math.max(0.15, Number(state.lineWidth) / 2);
    const color = state.color;
    if (area.width < 0 || area.height < 0) return;

    const grid = getGridMetrics(area, state);
    for (let j = 0; j <= grid.rows; j++) {
      const y = grid.y0 + j * grid.cell;
      for (let i = 0; i <= grid.cols; i++) {
        const x = grid.x0 + i * grid.cell;
        renderer.dot(x, y, r, { color: color });
      }
    }
  }

  function drawLined(renderer, state, pageW, pageH) {
    const area = getArea(state, pageW, pageH);
    const spacing = Number(state.spacing);
    const opts = { width: Number(state.lineWidth), color: state.color };
    if (area.width < 0 || area.height < 0) return;

    const rows = Math.max(1, Math.floor((area.height + 1e-6) / spacing));
    // Fill the usable height exactly so the ruled area has no incomplete row.
    const step = area.height / rows;
    for (let i = 0; i <= rows; i++) {
      const y = area.top + i * step;
      renderer.line(area.left, y, area.right, y, opts);
    }
  }

  function drawHandwriting(renderer, state, pageW, pageH) {
    const area = getArea(state, pageW, pageH);
    const hw = state.handwriting || {};
    const lineHeight = Number(hw.lineHeight);
    const midRatio = Number(hw.midlineRatio);
    const gap = Number(hw.blockGap);
    const color = state.color;
    const width = Number(state.lineWidth);
    if (area.width < 0 || area.height < 0) return;

    let y = area.top;
    while (y + lineHeight <= area.bottom + 1e-6) {
      const top = y;
      const mid = y + lineHeight * midRatio;
      const base = y + lineHeight;

      renderer.line(area.left, top, area.right, top, { width: width, color: color });
      renderer.line(area.left, mid, area.right, mid, { width: Math.max(0.1, width * 0.8), color: color, dash: [2, 2] });
      renderer.line(area.left, base, area.right, base, { width: Math.max(width, 0.2), color: color });

      y = base + gap;
      if (lineHeight + gap < 1) break;
    }
  }

  function drawPaper(renderer, state) {
    const dims = getPageDimensions(state);
    const pageW = dims.width;
    const pageH = dims.height;
    renderer.clear(pageW, pageH);

    switch (state.paperType) {
      case "dot":
        drawDots(renderer, state, pageW, pageH);
        break;
      case "lined":
        drawLined(renderer, state, pageW, pageH);
        break;
      case "handwriting":
        drawHandwriting(renderer, state, pageW, pageH);
        break;
      case "graph":
      default:
        drawGraph(renderer, state, pageW, pageH);
        break;
    }

    return { pageW: pageW, pageH: pageH };
  }

  function renderToCanvas(canvas, state, options) {
    options = options || {};
    const dims = getPageDimensions(state);
    const pageW = dims.width;
    const pageH = dims.height;
    const stage = canvas.closest(".preview-stage") || (canvas.parentElement ? canvas.parentElement.parentElement : null);
    const stageStyle = stage ? window.getComputedStyle(stage) : null;
    const padX = stageStyle ? (parseFloat(stageStyle.paddingLeft) || 0) + (parseFloat(stageStyle.paddingRight) || 0) : 48;
    const padY = stageStyle ? (parseFloat(stageStyle.paddingTop) || 0) + (parseFloat(stageStyle.paddingBottom) || 0) : 48;
    const borderX = stageStyle ? (parseFloat(stageStyle.borderLeftWidth) || 0) + (parseFloat(stageStyle.borderRightWidth) || 0) : 2;
    const availW = Math.max(160, ((stage ? stage.clientWidth : 600) - padX - borderX));
    const availH = Math.max(160, ((options.maxHeight || (window.innerHeight * 0.72)) - padY));

    const fitScale = Math.min(availW / pageW, availH / pageH);
    const zoom = options.zoom;
    let scale;
    if (zoom && zoom !== "fit") {
      const z = Number(zoom);
      scale = (96 / 25.4) * (Number.isFinite(z) && z > 0 ? z : 1);
    } else {
      scale = fitScale;
    }
    const cssW = Math.floor(pageW * scale);
    const cssH = Math.floor(pageH * scale);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;

    const renderer = createCanvasRenderer(ctx, scale);
    drawPaper(renderer, state);

    return { pageW: pageW, pageH: pageH, scale: scale, cssW: cssW, cssH: cssH };
  }

  function renderToPdf(state, jsPDF) {
    const dims = getPageDimensions(state);
    const pageW = dims.width;
    const pageH = dims.height;
    const orientation = state.orientation === "landscape" ? "landscape" : "portrait";
    const doc = new jsPDF({ orientation: orientation, unit: "mm", format: [pageW, pageH] });
    const renderer = createPdfRenderer(doc);
    drawPaper(renderer, state);
    return doc;
  }

  root.PaperRender = {
    createCanvasRenderer: createCanvasRenderer,
    createPdfRenderer: createPdfRenderer,
    getLayoutInfo: getLayoutInfo,
    drawPaper: drawPaper,
    renderToCanvas: renderToCanvas,
    renderToPdf: renderToPdf,
  };
})(window);
