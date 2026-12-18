(function (root) {
  const PAGE_SIZES = {
    a4: { width: 210, height: 297, label: "A4 (210 × 297 mm)" },
    letter: { width: 215.9, height: 279.4, label: "Letter (8.5 × 11 in)" },
  };

  const PAPER_TYPES = {
    graph: "Graph paper",
    dot: "Dot grid",
    lined: "Lined",
    handwriting: "Handwriting",
  };

  const BASE = {
    pageSize: "a4",
    orientation: "portrait",
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    lineWidth: 0.2,
    color: "#c8c8c8",
    gridMode: "spacing",
    cols: 38,
    rows: 55,
  };

  const DEFAULTS = {
    graph: Object.assign({}, BASE, {
      paperType: "graph",
      spacing: 5,
      gridMode: "spacing",
      cols: 38,
      rows: 55,
      margin: { top: 10, right: 10, bottom: 10, left: 10 },
      lineWidth: 0.2,
      color: "#c8c8c8",
      handwriting: { lineHeight: 10, midlineRatio: 0.5, blockGap: 8 },
    }),
    dot: Object.assign({}, BASE, {
      paperType: "dot",
      spacing: 5,
      gridMode: "spacing",
      cols: 38,
      rows: 55,
      margin: { top: 10, right: 10, bottom: 10, left: 10 },
      lineWidth: 0.3,
      color: "#b5b5b5",
      handwriting: { lineHeight: 10, midlineRatio: 0.5, blockGap: 8 },
    }),
    lined: Object.assign({}, BASE, {
      paperType: "lined",
      spacing: 8,
      margin: { top: 15, right: 15, bottom: 15, left: 15 },
      lineWidth: 0.2,
      color: "#c8c8c8",
      handwriting: { lineHeight: 10, midlineRatio: 0.5, blockGap: 8 },
    }),
    handwriting: Object.assign({}, BASE, {
      paperType: "handwriting",
      spacing: 8,
      margin: { top: 15, right: 15, bottom: 15, left: 15 },
      lineWidth: 0.2,
      color: "#9aa7b2",
      handwriting: { lineHeight: 10, midlineRatio: 0.5, blockGap: 8 },
    }),
  };

  const COUNT_LIMITS = { colsMin: 1, colsMax: 200, rowsMin: 1, rowsMax: 300 };

  function supportsCountMode(paperType) {
    return paperType === "graph" || paperType === "dot";
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getDefaults(paperType) {
    const key = DEFAULTS[paperType] ? paperType : "graph";
    return clone(DEFAULTS[key]);
  }

  function getPageDimensions(state) {
    const size = PAGE_SIZES[state.pageSize] || PAGE_SIZES.a4;
    const portrait = state.orientation !== "landscape";
    return portrait
      ? { width: size.width, height: size.height }
      : { width: size.height, height: size.width };
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function isHexColor(value) {
    return /^#([0-9a-fA-F]{6})$/.test(String(value || "").trim());
  }

  function normalizeHexColor(value, fallback) {
    const v = String(value || "").trim();
    if (isHexColor(v)) return v.toLowerCase();
    const short = /^#([0-9a-fA-F]{3})$/.exec(v);
    if (short) {
      const parts = short[1].split("");
      return ("#" + parts[0] + parts[0] + parts[1] + parts[1] + parts[2] + parts[2]).toLowerCase();
    }
    return fallback;
  }

  function validateState(state) {
    const errors = {};
    const page = getPageDimensions(state);
    const m = state.margin || {};

    ["top", "right", "bottom", "left"].forEach(function (f) {
      const v = Number(m[f]);
      if (!Number.isFinite(v) || v < 0 || v > 50) {
        errors["margin." + f] = "Margins must be between 0 and 50 mm.";
      }
    });

    const left = Number(m.left);
    const right = Number(m.right);
    const top = Number(m.top);
    const bottom = Number(m.bottom);
    if ([left, right, top, bottom].every(Number.isFinite)) {
      if (page.width - left - right < 20) {
        errors["margin.horizontal"] = "Horizontal margins leave too little space (min 20 mm).";
      }
      if (page.height - top - bottom < 20) {
        errors["margin.vertical"] = "Vertical margins leave too little space (min 20 mm).";
      }
    }

    const countMode = state.gridMode === "count" && supportsCountMode(state.paperType);
    if (countMode) {
      const cols = Number(state.cols);
      if (!Number.isFinite(cols) || !Number.isInteger(cols) || cols < COUNT_LIMITS.colsMin || cols > COUNT_LIMITS.colsMax) {
        errors.cols = "Squares wide must be a whole number between " + COUNT_LIMITS.colsMin + " and " + COUNT_LIMITS.colsMax + ".";
      }
      const rows = Number(state.rows);
      if (!Number.isFinite(rows) || !Number.isInteger(rows) || rows < COUNT_LIMITS.rowsMin || rows > COUNT_LIMITS.rowsMax) {
        errors.rows = "Squares tall must be a whole number between " + COUNT_LIMITS.rowsMin + " and " + COUNT_LIMITS.rowsMax + ".";
      }
    } else {
      const spacing = Number(state.spacing);
      if (!Number.isFinite(spacing) || spacing < 1 || spacing > 50) {
        errors.spacing = "Spacing must be between 1 and 50 mm.";
      }
    }

    const lineWidth = Number(state.lineWidth);
    if (!Number.isFinite(lineWidth) || lineWidth < 0.1 || lineWidth > 2) {
      errors.lineWidth = "Line width must be between 0.1 and 2 mm.";
    }

    if (!isHexColor(normalizeHexColor(state.color, ""))) {
      errors.color = "Color must be a valid hex color.";
    }

    if (state.paperType === "handwriting") {
      const hw = state.handwriting || {};
      const lh = Number(hw.lineHeight);
      if (!Number.isFinite(lh) || lh < 4 || lh > 40) {
        errors["handwriting.lineHeight"] = "Line height must be between 4 and 40 mm.";
      }
      const mr = Number(hw.midlineRatio);
      if (!Number.isFinite(mr) || mr < 0.2 || mr > 0.8) {
        errors["handwriting.midlineRatio"] = "Midline position must be between 20% and 80%.";
      }
      const gap = Number(hw.blockGap);
      if (!Number.isFinite(gap) || gap < 0 || gap > 30) {
        errors["handwriting.blockGap"] = "Block gap must be between 0 and 30 mm.";
      }
    }

    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  function sanitizeState(input) {
    const base = getDefaults(input && input.paperType);
    const s = Object.assign({}, base, input || {});
    s.paperType = DEFAULTS[s.paperType] ? s.paperType : base.paperType;
    s.pageSize = PAGE_SIZES[s.pageSize] ? s.pageSize : base.pageSize;
    s.orientation = s.orientation === "landscape" ? "landscape" : "portrait";

    const m = Object.assign({}, base.margin, (input && input.margin) || {});
    s.margin = {
      top: clamp(Number(m.top), 0, 50),
      right: clamp(Number(m.right), 0, 50),
      bottom: clamp(Number(m.bottom), 0, 50),
      left: clamp(Number(m.left), 0, 50),
    };
    if (!Number.isFinite(s.margin.top)) s.margin.top = base.margin.top;
    if (!Number.isFinite(s.margin.right)) s.margin.right = base.margin.right;
    if (!Number.isFinite(s.margin.bottom)) s.margin.bottom = base.margin.bottom;
    if (!Number.isFinite(s.margin.left)) s.margin.left = base.margin.left;

    s.spacing = clamp(Number(s.spacing), 1, 50);
    if (!Number.isFinite(s.spacing)) s.spacing = base.spacing;
    s.gridMode = s.gridMode === "count" && supportsCountMode(s.paperType) ? "count" : "spacing";
    s.cols = clamp(Math.round(Number(s.cols)), COUNT_LIMITS.colsMin, COUNT_LIMITS.colsMax);
    if (!Number.isFinite(s.cols)) s.cols = base.cols;
    s.rows = clamp(Math.round(Number(s.rows)), COUNT_LIMITS.rowsMin, COUNT_LIMITS.rowsMax);
    if (!Number.isFinite(s.rows)) s.rows = base.rows;
    s.lineWidth = clamp(Number(s.lineWidth), 0.1, 2);
    if (!Number.isFinite(s.lineWidth)) s.lineWidth = base.lineWidth;
    s.color = normalizeHexColor(s.color, base.color);

    const hw = Object.assign({}, base.handwriting, (input && input.handwriting) || {});
    s.handwriting = {
      lineHeight: clamp(Number(hw.lineHeight), 4, 40),
      midlineRatio: clamp(Number(hw.midlineRatio), 0.2, 0.8),
      blockGap: clamp(Number(hw.blockGap), 0, 30),
    };
    if (!Number.isFinite(s.handwriting.lineHeight)) s.handwriting.lineHeight = base.handwriting.lineHeight;
    if (!Number.isFinite(s.handwriting.midlineRatio)) s.handwriting.midlineRatio = base.handwriting.midlineRatio;
    if (!Number.isFinite(s.handwriting.blockGap)) s.handwriting.blockGap = base.handwriting.blockGap;

    const page = getPageDimensions(s);
    if (page.width - s.margin.left - s.margin.right < 20 || page.height - s.margin.top - s.margin.bottom < 20) {
      s.margin = clone(base.margin);
    }

    return s;
  }

  function makeFilename(state) {
    const type = state.paperType || "paper";
    const size = state.pageSize || "a4";
    const orient = state.orientation === "landscape" ? "landscape" : "portrait";
    const parts = [type, size, orient];
    if (type === "graph" || type === "dot") {
      if (state.gridMode === "count") {
        const cols = Number(state.cols);
        const rows = Number(state.rows);
        if (Number.isFinite(cols) && Number.isFinite(rows)) {
          parts.push(Math.round(cols) + "x" + Math.round(rows));
        }
      } else {
        const spacing = Number(state.spacing);
        if (Number.isFinite(spacing)) {
          parts.push(String(spacing).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1") + "mm");
        }
      }
    } else if (type === "lined") {
      const spacing = Number(state.spacing);
      if (Number.isFinite(spacing)) {
        parts.push(String(spacing).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1") + "mm");
      }
    } else {
      const lh = Number(state.handwriting && state.handwriting.lineHeight);
      if (Number.isFinite(lh)) parts.push("lh" + String(lh).replace(/\.0+$/, "") + "mm");
    }
    return parts.join("-") + ".pdf";
  }

  root.PaperPresets = {
    PAGE_SIZES: PAGE_SIZES,
    PAPER_TYPES: PAPER_TYPES,
    DEFAULTS: DEFAULTS,
    COUNT_LIMITS: COUNT_LIMITS,
    supportsCountMode: supportsCountMode,
    getDefaults: getDefaults,
    getPageDimensions: getPageDimensions,
    clamp: clamp,
    isHexColor: isHexColor,
    normalizeHexColor: normalizeHexColor,
    validateState: validateState,
    sanitizeState: sanitizeState,
    makeFilename: makeFilename,
  };
})(window);
