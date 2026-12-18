(function () {
  const P = window.PaperPresets;
  const R = window.PaperRender;

  let state = P.getDefaults("graph");
  let lastValidState = JSON.parse(JSON.stringify(state));
  let renderQueued = false;
  let debounceTimer = null;
  const els = {};

  function $(id) { return document.getElementById(id); }

  function getRadio(name, fallback) {
    const el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : fallback;
  }

  function setRadio(name, value) {
    const inputs = document.querySelectorAll('input[name="' + name + '"]');
    let matched = false;
    Array.prototype.forEach.call(inputs, function (input) {
      const on = input.value === value;
      input.checked = on;
      if (on) matched = true;
    });
    if (!matched && inputs.length) inputs[0].checked = true;
  }

  function cacheEls() {
    els.form = $("controls-form");
    els.sizingRow = $("sizing-row");
    els.spacing = $("spacing");
    els.spacingField = $("spacing-field");
    els.spacingLabel = $("spacing-label");
    els.cols = $("cols");
    els.rows = $("rows");
    els.colsField = $("cols-field");
    els.rowsField = $("rows-field");
    els.gridModeWrap = $("grid-mode-wrap");
    els.gridHint = $("grid-hint");
    els.lineWidth = $("lineWidth");
    els.color = $("color");
    els.colorHex = $("colorHex");
    els.marginTop = $("marginTop");
    els.marginRight = $("marginRight");
    els.marginBottom = $("marginBottom");
    els.marginLeft = $("marginLeft");
    els.uniformMargin = $("uniformMargin");
    els.lineHeight = $("lineHeight");
    els.midlineRatio = $("midlineRatio");
    els.midlineRatioValue = $("midlineRatioValue");
    els.blockGap = $("blockGap");
    els.handwritingControls = $("handwriting-controls");
    els.canvas = $("preview-canvas");
    els.previewMeta = $("preview-meta");
    els.previewZoom = $("previewZoom");
    els.downloadBtn = $("downloadBtn");
    els.printBtn = $("printBtn");
    els.resetBtn = $("resetBtn");
    els.errors = $("form-errors");
    els.pageSizeHint = $("page-size-hint");
  }

  function fmtMm(n) {
    const v = Math.round(n * 100) / 100;
    return String(v).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function updateGridHint() {
    if (!els.gridHint) return;
    const supportsCount = P.supportsCountMode(state.paperType);
    els.gridHint.hidden = !supportsCount;
    if (!supportsCount) return;
    const info = R.getLayoutInfo(state);
    const gridSize = info.cols + " × " + info.rows + " squares";
    if (state.gridMode === "count") {
      els.gridHint.textContent = "Each square is " + fmtMm(info.cell) + " mm. Grid: " + gridSize + ".";
    } else {
      els.gridHint.textContent = "Fits " + gridSize + " at " + fmtMm(info.cell) + " mm each.";
    }
  }

  function updateConditionalControls() {
    const isHandwriting = state.paperType === "handwriting";
    const supportsCount = P.supportsCountMode(state.paperType);
    const isCount = supportsCount && state.gridMode === "count";

    els.handwritingControls.hidden = !isHandwriting;
    els.gridModeWrap.hidden = !supportsCount;
    if (els.sizingRow) els.sizingRow.hidden = isHandwriting;
    els.spacingField.hidden = isHandwriting || isCount;
    els.colsField.hidden = !isCount;
    els.rowsField.hidden = !isCount;

    if (state.paperType === "dot") {
      els.spacingLabel.textContent = "Dot spacing (mm)";
    } else if (state.paperType === "lined") {
      els.spacingLabel.textContent = "Line spacing (mm)";
    } else {
      els.spacingLabel.textContent = "Square size (mm)";
    }

    updateGridHint();
  }

  function updatePageHint() {
    const dims = P.getPageDimensions(state);
    const label = state.pageSize === "letter" ? "Letter" : "A4";
    const typeName = P.PAPER_TYPES[state.paperType] || "Paper";
    els.pageSizeHint.textContent = label + " · " + fmtMm(dims.width) + " × " + fmtMm(dims.height) + " mm · " + state.orientation;
    els.previewMeta.textContent = typeName + " · " + label + " " + state.orientation + " · " + fmtMm(dims.width) + " × " + fmtMm(dims.height) + " mm";
  }

  function syncFormFromState() {
    setRadio("paperType", state.paperType);
    setRadio("pageSize", state.pageSize);
    setRadio("orientation", state.orientation);
    setRadio("gridMode", state.gridMode);
    els.spacing.value = state.spacing;
    els.cols.value = state.cols;
    els.rows.value = state.rows;
    els.lineWidth.value = state.lineWidth;
    els.color.value = state.color;
    els.colorHex.value = state.color;
    els.marginTop.value = state.margin.top;
    els.marginRight.value = state.margin.right;
    els.marginBottom.value = state.margin.bottom;
    els.marginLeft.value = state.margin.left;
    els.lineHeight.value = state.handwriting.lineHeight;
    els.midlineRatio.value = Math.round(state.handwriting.midlineRatio * 100);
    els.midlineRatioValue.textContent = Math.round(state.handwriting.midlineRatio * 100) + "%";
    els.blockGap.value = state.handwriting.blockGap;
    updateConditionalControls();
    updatePageHint();
  }

  function readStateFromForm() {
    return {
      paperType: getRadio("paperType", state.paperType),
      pageSize: getRadio("pageSize", state.pageSize),
      orientation: getRadio("orientation", state.orientation),
      gridMode: getRadio("gridMode", "spacing"),
      spacing: parseFloat(els.spacing.value),
      cols: parseFloat(els.cols.value),
      rows: parseFloat(els.rows.value),
      lineWidth: parseFloat(els.lineWidth.value),
      color: P.normalizeHexColor(els.colorHex.value || els.color.value, state.color),
      margin: {
        top: parseFloat(els.marginTop.value),
        right: parseFloat(els.marginRight.value),
        bottom: parseFloat(els.marginBottom.value),
        left: parseFloat(els.marginLeft.value),
      },
      handwriting: {
        lineHeight: parseFloat(els.lineHeight.value),
        midlineRatio: parseFloat(els.midlineRatio.value) / 100,
        blockGap: parseFloat(els.blockGap.value),
      },
    };
  }

  function showErrors(errors) {
    const messages = Object.keys(errors).map(function (k) { return errors[k]; });
    const unique = messages.filter(function (m, i) { return messages.indexOf(m) === i; });
    if (unique.length === 0) {
      els.errors.innerHTML = "";
      els.errors.hidden = true;
      return;
    }
    els.errors.innerHTML = "<strong>Please fix the following:</strong><ul>" + unique.map(function (m) { return "<li>" + escapeHtml(m) + "</li>"; }).join("") + "</ul>";
    els.errors.hidden = false;
  }

  function scheduleRender(immediate) {
    if (immediate) {
      if (debounceTimer) clearTimeout(debounceTimer);
      doRender();
      return;
    }
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { doRender(); }, 120);
  }

  function getPreviewZoom() {
    if (!els.previewZoom) return "fit";
    return els.previewZoom.value || "fit";
  }

  function doRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      try {
        R.renderToCanvas(els.canvas, state, { maxHeight: window.innerHeight * 0.72, zoom: getPreviewZoom() });
        updatePageHint();
      } catch (err) {
        console.error("Render failed", err);
        showErrors({ render: "Preview rendering failed. Try resetting to defaults." });
      }
    });
  }

  function applyState(next, opts) {
    opts = opts || {};
    const render = opts.render !== false;
    const syncForm = !!opts.syncForm;
    const immediate = !!opts.immediate;

    const validation = P.validateState(next);
    if (validation.ok) {
      state = next;
      lastValidState = JSON.parse(JSON.stringify(state));
      showErrors({});
    } else {
      showErrors(validation.errors);
      const sanitized = P.sanitizeState(next);
      const reval = P.validateState(sanitized);
      if (reval.ok) {
        state = sanitized;
        lastValidState = JSON.parse(JSON.stringify(state));
      } else {
        state = JSON.parse(JSON.stringify(lastValidState));
      }
    }

    if (syncForm) syncFormFromState();
    updateConditionalControls();
    if (render) scheduleRender(immediate);
  }

  function onFormInput(e) {
    const target = e.target;
    if (!target) return;

    if (target === els.uniformMargin) {
      if (els.uniformMargin.checked) {
        const v = els.marginTop.value;
        els.marginRight.value = v;
        els.marginBottom.value = v;
        els.marginLeft.value = v;
      }
    }

    if (els.uniformMargin.checked && target === els.marginTop) {
      const v = els.marginTop.value;
      els.marginRight.value = v;
      els.marginBottom.value = v;
      els.marginLeft.value = v;
    }

    if (target === els.color) {
      els.colorHex.value = els.color.value;
    } else if (target === els.colorHex) {
      const normalized = P.normalizeHexColor(els.colorHex.value, state.color);
      if (normalized) {
        els.color.value = normalized;
      }
    }

    if (target.name === "paperType") {
      const prev = state;
      const newType = target.value;
      const nextDefaults = P.getDefaults(newType);
      nextDefaults.pageSize = prev.pageSize;
      nextDefaults.orientation = prev.orientation;
      nextDefaults.margin = JSON.parse(JSON.stringify(prev.margin));
      nextDefaults.color = prev.color;
      nextDefaults.lineWidth = prev.lineWidth;
      if (P.supportsCountMode(prev.paperType) && P.supportsCountMode(newType)) {
        nextDefaults.gridMode = prev.gridMode;
        nextDefaults.spacing = prev.spacing;
        nextDefaults.cols = prev.cols;
        nextDefaults.rows = prev.rows;
      }
      state = P.sanitizeState(nextDefaults);
      lastValidState = JSON.parse(JSON.stringify(state));
      showErrors({});
      syncFormFromState();
      scheduleRender(true);
      return;
    }

    if (target.name === "gridMode") {
      if (target.value === "count") {
        const dims = P.getPageDimensions(state);
        const typedSpacing = parseFloat(els.spacing.value);
        const spacing = Number.isFinite(typedSpacing) && typedSpacing >= 1 && typedSpacing <= 50 ? typedSpacing : state.spacing;
        const areaW = dims.width - state.margin.left - state.margin.right;
        const areaH = dims.height - state.margin.top - state.margin.bottom;
        const limits = P.COUNT_LIMITS;
        els.cols.value = P.clamp(Math.floor(areaW / spacing), limits.colsMin, limits.colsMax);
        els.rows.value = P.clamp(Math.floor(areaH / spacing), limits.rowsMin, limits.rowsMax);
      }
      applyState(readStateFromForm(), { render: true, immediate: true });
      return;
    }

    if (target === els.midlineRatio) {
      els.midlineRatioValue.textContent = els.midlineRatio.value + "%";
    }

    if (target === els.colorHex && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(els.colorHex.value.trim())) {
      showErrors({ color: "Color must be a valid hex color (e.g. #c8c8c8)." });
      return;
    }

    const next = readStateFromForm();
    applyState(next, {
      render: true,
      syncForm: false,
      immediate: target.type === "color" || target.tagName === "SELECT" || target.type === "radio",
    });
  }

  function onFormBlur(e) {
    const target = e.target;
    if (target === els.colorHex) {
      const normalized = P.normalizeHexColor(els.colorHex.value, state.color);
      els.colorHex.value = normalized;
      els.color.value = normalized;
      applyState(readStateFromForm(), { render: true, immediate: true });
    }
    if (target && target.type === "number") {
      const next = P.sanitizeState(readStateFromForm());
      const validation = P.validateState(next);
      if (validation.ok) {
        state = next;
        lastValidState = JSON.parse(JSON.stringify(state));
        syncFormFromState();
        showErrors({});
        scheduleRender(true);
      }
    }
  }

  function getJsPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
    return null;
  }

  function handleDownload() {
    const jsPDF = getJsPDF();
    if (!jsPDF) {
      showErrors({ pdf: "PDF library not loaded. Check your connection and reload." });
      return;
    }
    const validation = P.validateState(state);
    if (!validation.ok) {
      showErrors(validation.errors);
      return;
    }
    try {
      const doc = R.renderToPdf(state, jsPDF);
      doc.save(P.makeFilename(state));
    } catch (err) {
      console.error("PDF generation failed", err);
      showErrors({ pdf: "Could not generate the PDF. Try resetting to defaults." });
    }
  }

  function handlePrint() {
    const jsPDF = getJsPDF();
    if (!jsPDF) {
      showErrors({ pdf: "PDF library not loaded. Check your connection and reload." });
      return;
    }
    const validation = P.validateState(state);
    if (!validation.ok) {
      showErrors(validation.errors);
      return;
    }
    try {
      const doc = R.renderToPdf(state, jsPDF);
      doc.setProperties({ title: P.makeFilename(state).replace(/\.pdf$/i, "") });
      if (typeof doc.autoPrint === "function") {
        doc.autoPrint();
      }
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);

      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = url;
      iframe.onload = function () {
        setTimeout(function () {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch (e) {
            window.open(url, "_blank");
          }
          setTimeout(function () {
            URL.revokeObjectURL(url);
            iframe.remove();
          }, 60000);
        }, 250);
      };
      document.body.appendChild(iframe);
    } catch (err) {
      console.error("Print failed", err);
      showErrors({ pdf: "Could not open print dialog. Try Download PDF instead." });
    }
  }

  function handleReset() {
    state = P.getDefaults(state.paperType || "graph");
    lastValidState = JSON.parse(JSON.stringify(state));
    els.uniformMargin.checked = false;
    showErrors({});
    syncFormFromState();
    scheduleRender(true);
  }

  function onResize() {
    scheduleRender(true);
  }

  function init() {
    cacheEls();
    state = P.getDefaults("graph");
    lastValidState = JSON.parse(JSON.stringify(state));
    syncFormFromState();
    showErrors({});

    els.form.addEventListener("input", onFormInput);
    els.form.addEventListener("change", onFormInput);
    els.form.addEventListener("focusout", onFormBlur);
    els.downloadBtn.addEventListener("click", handleDownload);
    els.printBtn.addEventListener("click", handlePrint);
    els.resetBtn.addEventListener("click", handleReset);
    if (els.previewZoom) {
      els.previewZoom.addEventListener("change", function () { scheduleRender(true); });
    }
    window.addEventListener("resize", onResize);

    requestAnimationFrame(function () { doRender(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
