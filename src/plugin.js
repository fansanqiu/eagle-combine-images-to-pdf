/* global eagle, i18next */
import { PDFDocument, rgb } from "pdf-lib";

(() => {
  const fs = require("fs");
  const path = require("path");

  const SUPPORTED_EXTS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

  const state = {
    selectedItems: [],
    exportableItems: [],
    skippedSelection: [],
    outputPath: "",
    isExporting: false,
    cancelRequested: false,
    lastResultPdfPath: ""
  };

  const dom = {
    selectedCount: document.getElementById("selectedCount"),
    exportableCount: document.getElementById("exportableCount"),
    selectionHint: document.getElementById("selectionHint"),
    refreshBtn: document.getElementById("refreshBtn"),
    fitMode: document.getElementById("fitMode"),
    marginPx: document.getElementById("marginPx"),
    outputPath: document.getElementById("outputPath"),
    openAfterExport: document.getElementById("openAfterExport"),
    revealAfterExport: document.getElementById("revealAfterExport"),
    exportBtn: document.getElementById("exportBtn"),
    closeBtn: document.getElementById("closeBtn"),
    progressCard: document.getElementById("progressCard"),
    progressBar: document.getElementById("progressBar"),
    progressText: document.getElementById("progressText"),
    cancelBtn: document.getElementById("cancelBtn"),
    resultCard: document.getElementById("resultCard"),
    resultText: document.getElementById("resultText"),
    resultActions: document.getElementById("resultActions"),
    openPdfBtn: document.getElementById("openPdfBtn"),
    revealPdfBtn: document.getElementById("revealPdfBtn")
  };

  function t(key, vars) {
    try {
      return i18next.t(key, vars);
    } catch {
      return key;
    }
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (!key) return;
      el.textContent = t(key);
    });
    document.title = t("ui.title");
  }

  function setHint(message) {
    dom.selectionHint.textContent = message || "";
  }

  function setOutputPath(newPath) {
    state.outputPath = newPath || "";
    dom.outputPath.value = state.outputPath;
  }

  function setExportEnabled(enabled) {
    dom.exportBtn.disabled = !enabled;
  }

  function setControlsDisabled(disabled) {
    dom.refreshBtn.disabled = disabled;
    dom.fitMode.disabled = disabled;
    dom.marginPx.disabled = disabled;
    dom.openAfterExport.disabled = disabled;
    dom.revealAfterExport.disabled = disabled;
    dom.closeBtn.disabled = disabled;
    dom.exportBtn.disabled = disabled;
  }

  function showProgress(show) {
    dom.progressCard.hidden = !show;
  }

  function showResult(show) {
    dom.resultCard.hidden = !show;
  }

  function defaultExportFileName() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return sanitizeFileName(`Eagle Export ${yyyy}-${mm}-${dd} ${hh}${mi}.pdf`);
  }

  function sanitizeFileName(name) {
    return name
      .replace(/[<>:\"/\\\\|?*\\x00-\\x1F]/g, "_")
      .replace(/\\s+/g, " ")
      .trim();
  }

  function normalizeExt(ext) {
    return String(ext || "")
      .replace(/^\\./, "")
      .toLowerCase();
  }

  function guessMimeFromExt(ext) {
    switch (normalizeExt(ext)) {
      case "jpg":
      case "jpeg":
        return "image/jpeg";
      case "png":
        return "image/png";
      case "webp":
        return "image/webp";
      case "gif":
        return "image/gif";
      default:
        return "application/octet-stream";
    }
  }

  function humanizeError(err) {
    const code = err?.code;
    if (code === "EACCES" || code === "EPERM") return t("err.noPermission");
    if (code === "ENOSPC") return t("err.diskFull");
    if (code === "ENOENT") return t("err.pathNotFound");
    if (code === "EBUSY") return t("err.fileInUse");
    const message = String(err?.message || err || "");
    return message ? message : t("err.unknown", { error: String(err) });
  }

  function normalizeDirForCompare(dirPath) {
    const resolved = path.resolve(dirPath);
    return process.platform === "win32" ? resolved.toLowerCase() : resolved;
  }

  function getUncategorizedOutputDir() {
    try {
      const userData = eagle.app.getPath("userData");
      const dir = path.join(userData, "CombineImagesToPDF", "Uncategorized");
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      return "";
    }
  }

  function computeDefaultOutputDir(items) {
    const dirs = new Map();

    for (const item of items) {
      if (!item?.filePath) continue;
      const dir = path.dirname(item.filePath);
      if (!dir) continue;
      const resolved = path.resolve(dir);
      dirs.set(normalizeDirForCompare(resolved), resolved);
      if (dirs.size > 1) break;
    }

    if (dirs.size === 1) return Array.from(dirs.values())[0];
    return getUncategorizedOutputDir();
  }

  function computeDefaultOutputPath() {
    const baseDir =
      computeDefaultOutputDir(state.exportableItems) ||
      computeDefaultOutputDir(state.selectedItems) ||
      "";
    if (!baseDir) return "";
    return path.join(baseDir, defaultExportFileName());
  }

  async function fileExists(filePath) {
    try {
      await fs.promises.access(filePath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async function getSelectedItems() {
    try {
      const selected = await eagle.item.getSelected();
      return Array.isArray(selected) ? selected : [];
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  function splitSelection(items) {
    const exportable = [];
    const skipped = [];

    for (const item of items) {
      const ext = normalizeExt(item.ext || path.extname(item.filePath));
      if (!SUPPORTED_EXTS.has(ext)) {
        skipped.push({ item, reason: `unsupported_ext:${ext || "unknown"}` });
        continue;
      }
      if (!item.filePath) {
        skipped.push({ item, reason: "missing_filePath" });
        continue;
      }
      exportable.push(item);
    }

    return { exportable, skipped };
  }

  async function refreshSelection() {
    state.selectedItems = await getSelectedItems();
    const { exportable, skipped } = splitSelection(state.selectedItems);
    state.exportableItems = exportable;
    state.skippedSelection = skipped;

    dom.selectedCount.textContent = String(state.selectedItems.length);
    dom.exportableCount.textContent = String(state.exportableItems.length);

    if (state.exportableItems.length < 2) {
      setHint(t("msg.needAtLeastTwo"));
    } else if (state.skippedSelection.length > 0) {
      setHint(t("msg.unsupportedSkipped", { count: state.skippedSelection.length }));
    } else {
      setHint("");
    }

    setOutputPath(computeDefaultOutputPath());

    setExportEnabled(state.exportableItems.length >= 2 && !!state.outputPath);
  }

  async function resolvePathConflict(filePath) {
    if (!(await fileExists(filePath))) return filePath;

    const buttons = [t("msg.conflictOverwrite"), t("msg.conflictRename"), t("msg.conflictCancel")];
    const name = path.basename(filePath);
    const message = t("msg.conflictMessage", { name });

    const res = await eagle.dialog.showMessageBox({
      type: "warning",
      title: t("msg.conflictTitle"),
      message,
      buttons
    });

    const response = res?.response ?? 2;
    if (response === 2) return null;
    if (response === 0) return filePath;

    const dir = path.dirname(filePath);
    const ext = path.extname(filePath);
    const base = path.basename(filePath, ext);
    for (let i = 1; i < 1000; i++) {
      const candidate = path.join(dir, `${base} (${i})${ext}`);
      // eslint-disable-next-line no-await-in-loop
      if (!(await fileExists(candidate))) return candidate;
    }
    return null;
  }

  function nextTick() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function decodeImageToPngBytes(filePath, mime) {
    const input = await fs.promises.readFile(filePath);
    const blob = new Blob([input], { type: mime });

    let bitmap;
    try {
      bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    } catch {
      bitmap = await createImageBitmap(blob);
    }

    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context not available");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();

    const outBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (!b) reject(new Error("Failed to encode PNG"));
          else resolve(b);
        },
        "image/png",
        1.0
      );
    });

    const buf = await outBlob.arrayBuffer();
    return new Uint8Array(buf);
  }

  function computePlacement({
    pageWidth,
    pageHeight,
    imageWidth,
    imageHeight,
    fitMode,
    marginPx
  }) {
    const margin = Math.max(0, Number.isFinite(marginPx) ? marginPx : 0);
    const availW = Math.max(1, pageWidth - margin * 2);
    const availH = Math.max(1, pageHeight - margin * 2);

    const scaleContain = Math.min(availW / imageWidth, availH / imageHeight);
    const scaleCover = Math.max(availW / imageWidth, availH / imageHeight);
    const scale = fitMode === "cover" ? scaleCover : scaleContain;

    const drawW = imageWidth * scale;
    const drawH = imageHeight * scale;
    const x = (pageWidth - drawW) / 2;
    const y = (pageHeight - drawH) / 2;

    return { x, y, width: drawW, height: drawH };
  }

  function getLogFilePath() {
    try {
      const userData = eagle.app.getPath("userData");
      const dir = path.join(userData, "CombineImagesToPDF");
      fs.mkdirSync(dir, { recursive: true });
      return path.join(dir, "export.log");
    } catch {
      return "";
    }
  }

  async function appendLog(entry) {
    const logFilePath = getLogFilePath();
    if (!logFilePath) return;
    try {
      const payload = JSON.stringify({ ts: Date.now(), ...entry });
      await fs.promises.appendFile(logFilePath, `${payload}\n`, "utf8");
    } catch {
      // ignore
    }
  }

  async function exportPdf() {
    if (state.isExporting) return;

    showResult(false);
    dom.resultActions.hidden = true;
    state.lastResultPdfPath = "";

    if (state.exportableItems.length < 2) {
      await eagle.dialog.showMessageBox({
        type: "info",
        title: t("ui.title"),
        message: t("msg.needAtLeastTwo"),
        buttons: ["OK"]
      });
      return;
    }

    setOutputPath(computeDefaultOutputPath());
    if (!state.outputPath) {
      await eagle.dialog.showMessageBox({
        type: "info",
        title: t("ui.title"),
        message: t("msg.outputUnavailable"),
        buttons: ["OK"]
      });
      return;
    }

    let resolvedPath = await resolvePathConflict(state.outputPath);
    if (!resolvedPath) return;
    setOutputPath(resolvedPath);

    state.isExporting = true;
    state.cancelRequested = false;
    setControlsDisabled(true);
    showProgress(true);
    dom.cancelBtn.disabled = false;

    dom.progressBar.value = 0;
    dom.progressText.textContent = "-";

    const startedAt = Date.now();
    const skipped = [];
    let pages = 0;

    await appendLog({
      level: "info",
      event: "export_start",
      outputPath: resolvedPath,
      selected: state.selectedItems.length,
      exportable: state.exportableItems.length
    });

    try {
      const pdfDoc = await PDFDocument.create();

      const fitMode = String(dom.fitMode.value || "contain");
      const marginPx = Number(dom.marginPx.value || 0);

      for (let i = 0; i < state.exportableItems.length; i++) {
        if (state.cancelRequested) break;

        const item = state.exportableItems[i];
        const name = item.name || path.basename(item.filePath || "");

        dom.progressBar.value = Math.round((i / state.exportableItems.length) * 100);
        dom.progressText.textContent = t("msg.progressItem", {
          index: i + 1,
          total: state.exportableItems.length,
          name
        });

        // Yield to the UI thread between iterations.
        // eslint-disable-next-line no-await-in-loop
        await nextTick();

        try {
          const ext = normalizeExt(item.ext || path.extname(item.filePath));

          // eslint-disable-next-line no-await-in-loop
          const inputBytes = await fs.promises.readFile(item.filePath);

          let image;
          if (ext === "jpg" || ext === "jpeg") {
            // eslint-disable-next-line no-await-in-loop
            image = await pdfDoc.embedJpg(inputBytes);
          } else if (ext === "png") {
            // eslint-disable-next-line no-await-in-loop
            image = await pdfDoc.embedPng(inputBytes);
          } else {
            const mime = guessMimeFromExt(ext);
            // eslint-disable-next-line no-await-in-loop
            const pngBytes = await decodeImageToPngBytes(item.filePath, mime);
            // eslint-disable-next-line no-await-in-loop
            image = await pdfDoc.embedPng(pngBytes);
          }

          const pageWidth = image.width;
          const pageHeight = image.height;
          const page = pdfDoc.addPage([pageWidth, pageHeight]);

          page.drawRectangle({
            x: 0,
            y: 0,
            width: pageWidth,
            height: pageHeight,
            color: rgb(1, 1, 1)
          });

          const placement = computePlacement({
            pageWidth,
            pageHeight,
            imageWidth: image.width,
            imageHeight: image.height,
            fitMode,
            marginPx
          });

          page.drawImage(image, placement);
          pages += 1;
        } catch (err) {
          skipped.push({ name, reason: String(err?.message || err) });
        }
      }

      if (state.cancelRequested) {
        showProgress(false);
        showResult(true);
        dom.resultText.textContent = t("msg.canceled");
        await appendLog({ level: "info", event: "export_canceled", pages });
        return;
      }

      if (pages === 0) throw new Error(t("err.noValidImages"));

      dom.progressBar.value = 100;
      dom.progressText.textContent = t("msg.progressFinalizing");

      await nextTick();
      const pdfBytes = await pdfDoc.save();
      try {
        await fs.promises.writeFile(resolvedPath, pdfBytes);
      } catch (err) {
        const fallbackDir = getUncategorizedOutputDir();
        const isAlreadyInFallbackDir =
          fallbackDir &&
          normalizeDirForCompare(path.dirname(resolvedPath)) === normalizeDirForCompare(fallbackDir);
        const isPermissionOrPathError =
          err?.code === "EACCES" || err?.code === "EPERM" || err?.code === "ENOENT" || err?.code === "ENOTDIR";

        if (!fallbackDir || isAlreadyInFallbackDir || !isPermissionOrPathError) throw err;

        const fallbackPath = path.join(fallbackDir, path.basename(resolvedPath));
        const resolvedFallbackPath = await resolvePathConflict(fallbackPath);
        if (!resolvedFallbackPath) return;

        resolvedPath = resolvedFallbackPath;
        setOutputPath(resolvedPath);
        await fs.promises.writeFile(resolvedPath, pdfBytes);
      }

      state.lastResultPdfPath = resolvedPath;

      try {
        const folder = (await eagle.folder.getSelected())?.[0];
        const folders = folder?.id ? [folder.id] : [];
        await eagle.item.addFromPath(resolvedPath, { folders });
      } catch (err) {
        await appendLog({
          level: "error",
          event: "import_failed",
          error: String(err?.message || err)
        });

        showProgress(false);
        showResult(true);
        dom.resultText.textContent = t("msg.importFailed", { error: String(err?.message || err) });
        dom.resultActions.hidden = false;
        dom.openPdfBtn.disabled = !state.lastResultPdfPath;
        dom.revealPdfBtn.disabled = !state.lastResultPdfPath;
        return;
      }

      const elapsedMs = Date.now() - startedAt;
      await appendLog({
        level: "info",
        event: "export_success",
        outputPath: resolvedPath,
        pages,
        skipped: skipped.length,
        elapsedMs
      });

      showProgress(false);
      showResult(true);
      const msgKey = skipped.length > 0 ? "msg.successWithSkipped" : "msg.success";
      dom.resultText.textContent = t(msgKey, {
        pages,
        path: resolvedPath,
        skipped: skipped.map((s) => s.name).slice(0, 20).join(", ")
      });

      dom.resultActions.hidden = false;
      dom.openPdfBtn.disabled = !state.lastResultPdfPath;
      dom.revealPdfBtn.disabled = !state.lastResultPdfPath;

      if (dom.openAfterExport.checked) {
        try {
          await eagle.shell.openPath(resolvedPath);
        } catch {
          // ignore
        }
      }
      if (dom.revealAfterExport.checked) {
        try {
          await eagle.shell.showItemInFolder(resolvedPath);
        } catch {
          // ignore
        }
      }
    } catch (err) {
      await appendLog({
        level: "error",
        event: "export_failed",
        error: String(err?.message || err)
      });

      showProgress(false);
      showResult(true);
      dom.resultText.textContent = t("msg.failed", { error: humanizeError(err) });
    } finally {
      state.isExporting = false;
      state.cancelRequested = false;
      setControlsDisabled(false);
      dom.cancelBtn.disabled = false;
      setExportEnabled(state.exportableItems.length >= 2 && !!state.outputPath);
    }
  }

  function bindUI() {
    dom.refreshBtn.addEventListener("click", refreshSelection);
    dom.exportBtn.addEventListener("click", exportPdf);
    dom.closeBtn.addEventListener("click", () => eagle.window.close());
    dom.cancelBtn.addEventListener("click", () => {
      state.cancelRequested = true;
      dom.cancelBtn.disabled = true;
    });

    dom.openPdfBtn.addEventListener("click", async () => {
      if (!state.lastResultPdfPath) return;
      await eagle.shell.openPath(state.lastResultPdfPath);
    });

    dom.revealPdfBtn.addEventListener("click", async () => {
      if (!state.lastResultPdfPath) return;
      await eagle.shell.showItemInFolder(state.lastResultPdfPath);
    });

    dom.fitMode.addEventListener("change", () => {
      setExportEnabled(state.exportableItems.length >= 2 && !!state.outputPath && !state.isExporting);
    });
    dom.marginPx.addEventListener("input", () => {
      setExportEnabled(state.exportableItems.length >= 2 && !!state.outputPath && !state.isExporting);
    });
  }

  eagle.onPluginCreate(async () => {
    applyI18n();
    bindUI();
    await refreshSelection();
  });
})();
