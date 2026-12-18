(function () {
  const P = window.PaperPresets;
  const R = window.PaperRender;

  let state = P.getDefaults("graph");
  let lastValidState = JSON.parse(JSON.stringify(state));
  let renderQueued = false;
  let debounceTimer = null;
  const els = {};

  function $(id) { return document.getElementById(id); }

  function cacheEls() {
    els.form = $("controls-form");
    els.paperType = $("paperType");
    els.pageSize = $("pageSize");
    els.orientation = $("orientation");
    els.spacing = $("spacing");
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
    els.spacingRow = $("spacing-row");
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

  function updateConditionalControls() {
    const isHandwriting = state.paperType === "handwriting";
    els.handwritingControls.hidden = !isHandwriting;
    const label = els.spacingRow.querySelector("label");
    if (isHandwriting) {
      label.textContent = "Grid spacing (not used)";
    } else if (state.paperType === "dot") {
      label.textContent = "Dot spacing (mm)";
    } else if (state.paperType === "lined") {
      label.textContent = "Line spacing (mm)";
    } else {
      label.textContent = "Grid spacing (mm)";
    }
    els.spacing.disabled = isHandwriting;
    els.spacingRow.classList.toggle("muted-row", isHandwriting);
  }

  function updatePageHint() {
    const dims = P.getPageDimensions(state);
    const label = state.pageSize === "letter" ? "Letter" : "A4";
    els.pageSizeHint.textContent = label + ": " + fmtMm(dims.width) + " × " + fmtMm(dims.height) + " mm (" + state.orientation + ")";
    els.previewMeta.textContent = label + " " + state.orientation + " · " + fmtMm(dims.width) + " × " + fmtMm(dims.height) + " mm · margins " + state.margin.top + "/" + state.margin.right + "/" + state.margin.bottom + "/" + state.margin.left + " mm";
  }

  function syncFormFromState() {
    els.paperType.value = state.paperType;
    els.pageSize.value = state.pageSize;
    els.orientation.value = state.orientation;
    els.spacing.value = state.spacing;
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
      paperType: els.paperType.value,
      pageSize: els.pageSize.value,
      orientation: els.orientation.value,
      spacing: parseFloat(els.spacing.value),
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

    if (target === els.paperType) {
      const nextDefaults = P.getDefaults(els.paperType.value);
      nextDefaults.pageSize = state.pageSize;
      nextDefaults.orientation = state.orientation;
      nextDefaults.margin = JSON.parse(JSON.stringify(state.margin));
      nextDefaults.color = state.color;
      nextDefaults.lineWidth = state.lineWidth;
      state = P.sanitizeState(nextDefaults);
      lastValidState = JSON.parse(JSON.stringify(state));
      showErrors({});
      syncFormFromState();
      scheduleRender(true);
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
    applyState(next, { render: true, syncForm: false, immediate: target.type === "color" || target.tagName === "SELECT" });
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
