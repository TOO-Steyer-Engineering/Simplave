/*
 * EasyERP-Bridge für die GenOffice-Editoren.
 *
 * Im Desktop stellt GenOffice seine Renderer über contextBridge.exposeInMainWorld
 * die Globals window.desktop / window.desktopApi / window.slidesApi / window.pdfApi /
 * window.markdownApi bereit (siehe apps/<app>/src/preload/index.ts). Diese Datei
 * stellt dieselben Globals im Browser bereit und leitet alles, was den
 * Hauptprozess bräuchte, per postMessage an die EasyERP-Hülle weiter.
 *
 * Nicht gebündelt: läuft als klassisches <script> vor dem Modul-Bundle des
 * Renderers, damit die Globals stehen, bevor dessen bootstrap() sie liest.
 */
(function () {
  "use strict";

  var CHANNEL = "easyerp-genoffice";
  var script = document.currentScript;
  var APP = (script && script.getAttribute("data-genoffice-app")) || "docs";
  var ORIGIN = window.location.origin;

  /* ---------------------------------------------------------------- Transport */

  var seq = 0;
  var pending = Object.create(null);
  var queue = [];
  var hostReady = false;
  var hostless = false;
  var listeners = Object.create(null);

  /**
   * Antworten, wenn keine EasyERP-Hülle zuhört. Der Renderer wartet in
   * bootstrap() auf getLanguage()/getTheme(); ohne Antwort bliebe die Seite
   * leer. So lässt sich ein Bundle auch direkt unter /genoffice/<app>/
   * öffnen — praktisch beim Prüfen eines neuen GenOffice-Release.
   */
  var HOSTLESS_DEFAULTS = {
    getLanguage: function () {
      return (navigator.language || "en").slice(0, 2);
    },
    getTheme: function () {
      return "light";
    },
    isBlankDocument: function () {
      return true;
    },
    hasDocument: function () {
      return false;
    },
    openDocument: function () {
      return null;
    },
    readDocument: function () {
      return null;
    },
    getRecentFiles: function () {
      return [];
    },
    getUsername: function () {
      return "";
    },
    getAiSettings: function () {
      return { provider: "none", apiKeys: {} };
    },
  };

  function goHostless() {
    if (hostReady || hostless) return;
    hostless = true;
    console.warn("[genoffice-bridge] Keine EasyERP-Hülle erreichbar — lokale Vorgaben aktiv.");
    var queued = queue;
    queue = [];
    for (var i = 0; i < queued.length; i += 1) answerLocally(queued[i]);
  }

  function answerLocally(message) {
    var entry = pending[message.id];
    if (!entry) return;
    delete pending[message.id];
    var fallback = HOSTLESS_DEFAULTS[message.method];
    entry.resolve(fallback ? fallback() : null);
  }

  function post(message) {
    message.channel = CHANNEL;
    message.app = APP;
    if (message.kind === "request") {
      if (hostless) {
        answerLocally(message);
        return;
      }
      if (!hostReady) {
        queue.push(message);
        return;
      }
    } else if (hostless) {
      return;
    }
    window.parent.postMessage(message, ORIGIN);
  }

  function flush() {
    var queued = queue;
    queue = [];
    for (var i = 0; i < queued.length; i += 1) window.parent.postMessage(queued[i], ORIGIN);
  }

  /** Ruft eine Methode der EasyERP-Hülle. */
  function call(method, args) {
    return new Promise(function (resolve, reject) {
      var id = "q" + (seq += 1);
      pending[id] = { resolve: resolve, reject: reject };
      post({ kind: "request", id: id, method: method, args: args || {} });
    });
  }

  /** Fire-and-forget an die Hülle (Dirty-Flag, Telemetrie). */
  function notify(event, payload) {
    post({ kind: "notify", event: event, payload: payload });
  }

  function on(event, handler) {
    if (typeof handler !== "function") return function () {};
    var set = listeners[event] || (listeners[event] = []);
    set.push(handler);
    return function () {
      var index = set.indexOf(handler);
      if (index >= 0) set.splice(index, 1);
    };
  }

  function emit(event, payload) {
    var set = listeners[event];
    if (!set) return;
    var snapshot = set.slice();
    for (var i = 0; i < snapshot.length; i += 1) {
      try {
        snapshot[i](payload);
      } catch (err) {
        console.error("[genoffice-bridge] Handler für " + event + " ist gescheitert", err);
      }
    }
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== ORIGIN) return;
    var data = event.data;
    if (!data || data.channel !== CHANNEL) return;

    if (data.kind === "host-ready") {
      hostReady = true;
      flush();
      return;
    }
    if (data.kind === "response") {
      var entry = pending[data.id];
      if (!entry) return;
      delete pending[data.id];
      if (data.ok) entry.resolve(data.value);
      else entry.reject(new Error(data.error || "EasyERP-Bridge: Aufruf fehlgeschlagen"));
      return;
    }
    if (data.kind === "event") emit(data.event, data.payload);
  });

  /**
   * Funktionen, die im Desktop der Electron-Hauptprozess erledigt und die im
   * Browser (noch) nicht zur Verfügung stehen. Wir lehnen sie nicht hart ab —
   * eine unbehandelte Rejection im Renderer würde die ganze Oberfläche
   * abschießen. Stattdessen melden wir sie der Hülle und liefern einen leeren
   * Wert im erwarteten Format.
   */
  function unsupported(feature, fallback) {
    notify("unsupported", { feature: feature });
    return Promise.resolve(fallback);
  }

  /* --------------------------------------------------------- Browser-Hilfsmittel */

  function pickLocalFile(accept) {
    return new Promise(function (resolve) {
      var input = document.createElement("input");
      input.type = "file";
      if (accept) input.accept = accept;
      input.style.display = "none";
      document.body.appendChild(input);
      input.addEventListener("change", function () {
        var file = input.files && input.files[0];
        document.body.removeChild(input);
        if (!file) {
          resolve(null);
          return;
        }
        file.arrayBuffer().then(function (bytes) {
          resolve({ name: file.name, type: file.type, bytes: bytes });
        });
      });
      input.addEventListener("cancel", function () {
        if (input.parentNode) document.body.removeChild(input);
        resolve(null);
      });
      input.click();
    });
  }

  function toBase64(bytes) {
    var view = new Uint8Array(bytes);
    var binary = "";
    for (var i = 0; i < view.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, view.subarray(i, i + 0x8000));
    }
    return window.btoa(binary);
  }

  function imageMime(name, type) {
    if (type === "image/png" || type === "image/jpeg" || type === "image/gif") return type;
    if (/\.png$/i.test(name)) return "image/png";
    if (/\.gif$/i.test(name)) return "image/gif";
    return "image/jpeg";
  }

  /** Endung, die GenOffice in der pptx erwartet — siehe slides-place-image.ts. */
  function imageExtension(name, type) {
    var match = /\.([a-z0-9]+)$/i.exec(name || "");
    var ext = match ? match[1].toLowerCase() : "";
    if (
      ext === "png" ||
      ext === "jpg" ||
      ext === "jpeg" ||
      ext === "gif" ||
      ext === "bmp" ||
      ext === "webp" ||
      ext === "tif" ||
      ext === "tiff"
    ) {
      return ext;
    }
    if (type === "image/png") return "png";
    if (type === "image/gif") return "gif";
    if (type === "image/webp") return "webp";
    if (type === "image/bmp") return "bmp";
    if (type === "image/tiff") return "tiff";
    return "jpg";
  }

  /** Natürliche Pixelgröße; ohne lesbares Bild das 4:3-Verhältnis des Desktops. */
  function imageNaturalSize(bytes, type) {
    return new Promise(function (resolve) {
      var blob = new Blob([bytes], { type: type || "application/octet-stream" });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve({
          width: img.naturalWidth || img.width || 4,
          height: img.naturalHeight || img.height || 3,
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve({ width: 4, height: 3 });
      };
      img.src = url;
    });
  }

  /**
   * Höchstens halb so groß wie die Folie, zentriert — dieselbe Formel wie
   * slides:insert-image im Desktop (src/lib/office/slides-place-image.ts).
   */
  function placeInsertedImage(natural, slide) {
    var nw = Math.max(natural.width, 1);
    var nh = Math.max(natural.height, 1);
    var scale = Math.min(slide.widthPx / 2 / nw, slide.heightPx / 2 / nh);
    var wPx = Math.max(1, Math.round(nw * scale));
    var hPx = Math.max(1, Math.round(nh * scale));
    return {
      xPx: Math.round((slide.widthPx - wPx) / 2),
      yPx: Math.round((slide.heightPx - hPx) / 2),
      wPx: wPx,
      hPx: hPx,
    };
  }

  /* ------------------------------------------------------------ Gemeinsame Teile */

  function shellApi() {
    return {
      getLanguage: function () {
        return call("getLanguage");
      },
      onLanguageChanged: function (handler) {
        return on("language", handler);
      },
      getTheme: function () {
        return call("getTheme");
      },
      onThemeChanged: function (handler) {
        return on("theme", handler);
      },
      onChromePressed: function (handler) {
        return on("chromePressed", handler);
      },
    };
  }

  /** Die AI-Seite von GenOffice hängt an Genspark-Credits — im ERP bewusst aus. */
  function aiApi() {
    return {
      getAiSettings: function () {
        return call("getAiSettings");
      },
      setAiSettings: function () {
        return unsupported("ai.setSettings", undefined);
      },
      aiChat: function () {
        return unsupported("ai.chat", { ok: false, error: "unavailable" });
      },
      aiStream: function () {
        return unsupported("ai.stream", undefined);
      },
      aiStreamCancel: function () {
        return Promise.resolve();
      },
      onAiStream: function (handler) {
        return on("aiStream", handler);
      },
      aiGskStatus: function () {
        return Promise.resolve({ loggedIn: false });
      },
      aiGskLogin: function () {
        return unsupported("ai.login", undefined);
      },
      webSearch: function () {
        return unsupported("ai.webSearch", { results: [], method: "error", error: "unavailable" });
      },
      imageSearch: function () {
        return unsupported("ai.imageSearch", { images: [], method: "error", error: "unavailable" });
      },
      fetchImage: function () {
        return unsupported("ai.fetchImage", null);
      },
      generateImage: function () {
        return unsupported("ai.generateImage", { ok: false, error: "unavailable" });
      },
    };
  }

  /** Chat-Anhänge: im Browser gibt es keine lokalen Pfade, also leer. */
  function attachmentsApi() {
    return {
      pickAttachments: function () {
        return unsupported("attachments.pick", null);
      },
      addAttachmentPaths: function () {
        return Promise.resolve({ accepted: [], rejected: [] });
      },
      addPastedImage: function () {
        return Promise.resolve({ accepted: [], rejected: [] });
      },
      readAttachment: function () {
        return Promise.resolve({ ok: false, error: "unavailable" });
      },
      readAttachmentImage: function () {
        return Promise.resolve({ ok: false, error: "unavailable" });
      },
      getPathForFile: function () {
        return "";
      },
    };
  }

  /** Chat-Verlauf liegt im Desktop in einem Projektordner — im ERP nicht aktiv. */
  function projectApi() {
    return {
      resolveChat: function () {
        return Promise.resolve(null);
      },
      appendChat: function () {
        return Promise.resolve();
      },
      loadChat: function () {
        return Promise.resolve([]);
      },
      rebindChat: function () {
        return Promise.resolve();
      },
      listProjects: function () {
        return Promise.resolve([]);
      },
      createProject: function () {
        return unsupported("project.create", null);
      },
      renameProject: function () {
        return unsupported("project.rename", null);
      },
      deleteProject: function () {
        return unsupported("project.delete", null);
      },
      moveFile: function () {
        return unsupported("project.moveFile", null);
      },
      getTimeline: function () {
        return Promise.resolve([]);
      },
    };
  }

  function assign(target) {
    for (var i = 1; i < arguments.length; i += 1) {
      var source = arguments[i];
      for (var key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key)) target[key] = source[key];
      }
    }
    return target;
  }

  /**
   * GenOffice legt pro Release Methoden nach — slidesApi allein hat 157. Was wir
   * nicht ausdrücklich abbilden, darf den Renderer nicht abschießen: ein
   * fehlender Aufruf würde sonst als TypeError die ganze Oberfläche kosten.
   * Deshalb liegt hinter jeder API ein Proxy, der Unbekanntes auffängt —
   * on*-Namen als Abo mit Abmeldefunktion, alles andere als gemeldeter
   * Leerlauf.
   */
  function withFallback(api, label) {
    var generated = Object.create(null);
    return new Proxy(api, {
      has: function () {
        return true;
      },
      get: function (target, prop) {
        if (typeof prop !== "string") return target[prop];
        if (prop in target) return target[prop];
        if (generated[prop]) return generated[prop];

        if (/^on[A-Z]/.test(prop)) {
          generated[prop] = function (handler) {
            return on(prop, handler);
          };
        } else {
          generated[prop] = function () {
            return unsupported(label + "." + prop, null);
          };
        }
        return generated[prop];
      },
    });
  }

  function expose(name, api) {
    Object.defineProperty(window, name, { value: api, writable: false, configurable: true });
  }

  /* --------------------------------------------------------------------- Docs */

  function installDocs() {
    var api = assign(shellApi(), aiApi(), attachmentsApi(), {
      openDocx: function () {
        return pickLocalFile(".docx").then(function (file) {
          if (!file) return null;
          return call("adoptLocalFile", { name: file.name, bytes: file.bytes });
        });
      },
      openDocxPath: function (path) {
        return call("openDocument", { path: path });
      },
      consumePendingOpenDocx: function () {
        return call("openDocument", {});
      },
      consumeNewBlankDoc: function () {
        return call("isBlankDocument");
      },
      onOpenDocx: function (handler) {
        return on("openDocument", handler);
      },
      onRenamedDocx: function (handler) {
        return on("renamed", handler);
      },
      saveDocx: function (path, data, auto) {
        return call("writeBytes", { path: path, bytes: data, auto: auto === true });
      },
      saveDocxAs: function (defaultName, data) {
        return call("writeBytes", { name: defaultName, bytes: data, saveAs: true });
      },
      saveDocxNew: function (defaultName, data) {
        return call("writeBytes", { name: defaultName, bytes: data });
      },
      writeRecoveryCopy: function () {
        return Promise.resolve({ ok: true });
      },
      onTeardown: function (handler) {
        return on("teardown", handler);
      },
      getRecentFiles: function () {
        return call("getRecentFiles");
      },
      pickImage: function () {
        return pickLocalFile("image/*").then(function (file) {
          if (!file) return null;
          return {
            base64: toBase64(file.bytes),
            mime: imageMime(file.name, file.type),
            name: file.name,
          };
        });
      },
      fontMetrics: function () {
        // Der Renderer fällt bei null auf die gebündelten Metriken zurück.
        return Promise.resolve(null);
      },
      print: function () {
        window.print();
        return Promise.resolve({ ok: true });
      },
      exportPdf: function () {
        window.print();
        return Promise.resolve({ ok: true, canceled: true });
      },
      printPdfBuffer: function () {
        return unsupported("docs.printPdfBuffer", { ok: false, error: "unavailable" });
      },
      saveMergedPdf: function () {
        return unsupported("docs.saveMergedPdf", { ok: false, error: "unavailable" });
      },
      openNewTab: function () {
        return unsupported("shell.newTab", undefined);
      },
      listDocsTabs: function () {
        return Promise.resolve([]);
      },
      focusDocsTab: function () {
        return Promise.resolve();
      },
      onMenuCommand: function (handler) {
        return on("menu", function (payload) {
          handler(payload && payload.command, payload && payload.value);
        });
      },
      onCloseCheck: function (handler) {
        return on("closeCheck", handler);
      },
      reportCloseCheck: function (state) {
        notify("closeCheck", state);
      },
      onCloseSaveRequest: function (handler) {
        return on("closeSave", handler);
      },
      reportCloseSaveResult: function (ok) {
        notify("closeSaveResult", { ok: ok === true });
      },
      reportViewMenuState: function (state) {
        notify("viewMenuState", state);
      },
    });

    expose("desktop", withFallback(api, "docs"));
    expose("projectApi", withFallback(projectApi(), "project"));
  }

  /* ----------------------------------------------------------------- Markdown */

  function installMarkdown() {
    var api = assign(shellApi(), aiApi(), {
      consumePending: function () {
        return call("openDocument", {}).then(function (doc) {
          return doc ? doc.path : null;
        });
      },
      readFile: function (path) {
        return call("readText", { path: path });
      },
      save: function (request) {
        return call("writeText", {
          text: request && request.text,
          name: request && request.suggestedName,
          saveAs: Boolean(request && request.mode === "saveAs"),
        });
      },
      setDirty: function (dirty) {
        notify("dirty", { dirty: dirty === true });
      },
      onSaveRequest: function (handler) {
        return on("saveRequest", function (payload) {
          handler((payload && payload.mode) || "save");
        });
      },
      onCloseSaveRequest: function (handler) {
        return on("closeSave", handler);
      },
      sendCloseSaveResult: function (ok) {
        notify("closeSaveResult", { ok: ok === true });
      },
      sendSaveRequestAck: function (ok) {
        notify("saveAck", { ok: ok === true });
      },
      onFileRenamed: function (handler) {
        return on("renamed", handler);
      },
      pickImage: function () {
        return pickLocalFile("image/*").then(function (file) {
          if (!file) return null;
          return { base64: toBase64(file.bytes), mime: imageMime(file.name, file.type) };
        });
      },
      saveImage: function (data) {
        // Bilder wandern als data:-URL in das Markdown, damit die Datei
        // selbsttragend bleibt (im ERP gibt es keinen Ordner daneben).
        var mime = (data && data.mime) || "image/png";
        return Promise.resolve({ ok: true, path: "data:" + mime + ";base64," + (data && data.base64) });
      },
      readImage: function (src) {
        return Promise.resolve({ ok: true, src: src });
      },
      onExportRequest: function (handler) {
        return on("export", handler);
      },
      onPrintRequest: function (handler) {
        return on("print", handler);
      },
      exportDocx: function (request) {
        return call("downloadBytes", {
          base64: request && request.base64,
          name: (request && request.suggestedName) || "export",
          extension: "docx",
        });
      },
      exportPdf: function () {
        window.print();
        return Promise.resolve({ ok: true, canceled: true });
      },
    });

    expose("markdownApi", withFallback(api, "markdown"));
    expose("projectApi", withFallback(projectApi(), "project"));
  }

  /* ---------------------------------------------------------------------- PDF */

  function installPdf() {
    var api = assign(shellApi(), aiApi(), {
      consumePending: function () {
        return call("openDocument", {}).then(function (doc) {
          return doc ? doc.path : null;
        });
      },
      readFile: function (path) {
        return call("readBytes", { path: path });
      },
      /*
       * GenOffice speichert PDFs nicht als fertige Bytes: save() bekommt
       * Bearbeitungsschritte (Markups, Formularwerte, Seitenoperationen), die
       * der Hauptprozess mit pdf-lib und PDFium zusammensetzt. Das läuft im
       * Browser nicht — Anzeigen und Kommentieren geht, Zurückschreiben nicht.
       */
      save: function () {
        return unsupported("pdf.save", { ok: false, error: "unavailable" });
      },
      validateTextEdits: function () {
        return unsupported("pdf.validateTextEdits", { ok: false, error: "unavailable" });
      },
      listEditFonts: function () {
        return Promise.resolve([]);
      },
      listPageImages: function () {
        return Promise.resolve([]);
      },
      listStaticFormFills: function () {
        return Promise.resolve([]);
      },
      pageImagePng: function () {
        return unsupported("pdf.pageImagePng", { ok: false, error: "unavailable" });
      },
      pagePreviewPng: function () {
        return unsupported("pdf.pagePreviewPng", { ok: false, error: "unavailable" });
      },
      extractPages: function () {
        return unsupported("pdf.extractPages", { ok: false, error: "unavailable" });
      },
      insertPdf: function () {
        return unsupported("pdf.insertPdf", { ok: false, error: "unavailable" });
      },
      insertBlankPage: function () {
        return unsupported("pdf.insertBlankPage", { ok: false, error: "unavailable" });
      },
      splitPdf: function () {
        return unsupported("pdf.splitPdf", { ok: false, error: "unavailable" });
      },
      mergePdf: function () {
        return unsupported("pdf.mergePdf", { ok: false, error: "unavailable" });
      },
      mergePages: function () {
        return unsupported("pdf.mergePages", { ok: false, error: "unavailable" });
      },
      replacePages: function () {
        return unsupported("pdf.replacePages", { ok: false, error: "unavailable" });
      },
      setPageSize: function () {
        return unsupported("pdf.setPageSize", { ok: false, error: "unavailable" });
      },
      splitPages: function () {
        return unsupported("pdf.splitPages", { ok: false, error: "unavailable" });
      },
      cropPages: function () {
        return unsupported("pdf.cropPages", { ok: false, error: "unavailable" });
      },
      exportImages: function () {
        return unsupported("pdf.exportImages", { ok: false, error: "unavailable" });
      },
      listSavedSignatures: function () {
        return Promise.resolve([]);
      },
      addSavedSignature: function () {
        return unsupported("pdf.addSignature", { ok: false, error: "unavailable" });
      },
      removeSavedSignature: function () {
        return unsupported("pdf.removeSignature", { ok: false, error: "unavailable" });
      },
      getUsername: function () {
        return call("getUsername");
      },
      setDirty: function (dirty) {
        notify("dirty", { dirty: dirty === true });
      },
      onCloseSaveRequest: function (handler) {
        return on("closeSave", handler);
      },
      sendCloseSaveResult: function (ok) {
        notify("closeSaveResult", { ok: ok === true });
      },
      onSaveAsRequest: function (handler) {
        return on("saveAs", handler);
      },
      sendSaveAsResult: function (ok) {
        notify("saveAsResult", { ok: ok === true });
      },
      onSaveAsFlow: function (handler) {
        return on("saveAsFlow", handler);
      },
      onPrintRequest: function (handler) {
        return on("print", handler);
      },
    });

    expose("pdfApi", withFallback(api, "pdf"));
  }

  /* ------------------------------------------------------------------- Sheets */

  /**
   * Anders als docs und markdown hält die Tabellen-App das Dokument nicht im
   * Renderer: sie liest Zellen, rechnet und schreibt xlsx über einen
   * Rust-Sidecar, den GenOffice im Desktop im Hauptprozess startet. In EasyERP
   * läuft dieser Sidecar auf dem Server hinter /api/office/sheets
   * (siehe src/app/api/office/sheets/route.ts).
   *
   * Die Aufrufe gehen von hier direkt dorthin, nicht über die Hülle: der iframe
   * hat dieselbe Herkunft, das Sitzungs-Cookie fährt also mit. Über die Hülle
   * laufen nur die Bytes — herein beim Öffnen, hinaus beim Speichern.
   */
  function installSheets() {
    var SHEETS_ROUTE = "/api/office/sheets";
    var sessionId = null;

    function callService(action, payload) {
      var body = assign({ action: action }, payload || {});
      if (sessionId && !body.sessionId) body.sessionId = sessionId;
      return window
        .fetch(SHEETS_ROUTE, {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(body),
        })
        .then(function (response) {
          return response.json().then(
            function (data) {
              if (response.ok) return data;
              throw new Error((data && data.error) || "Tabellen-Dienst nicht erreichbar.");
            },
            function () {
              throw new Error("Tabellen-Dienst nicht erreichbar.");
            },
          );
        });
    }

    var api = assign(shellApi(), aiApi(), attachmentsApi(), {
      /**
       * Der Renderer fragt beim Start, ob etwas zu öffnen ist, und ruft dann
       * selectWorkbook. Im Desktop stünde hier ein Dateidialog; hier liegt die
       * Arbeitsmappe schon in der Hülle.
       */
      hasQueuedWorkbook: function () {
        return call("hasDocument");
      },
      consumeNewBlankWorkbook: function () {
        return call("isBlankDocument");
      },
      selectWorkbook: function () {
        return Promise.all([call("readDocument"), call("getLanguage")]).then(function (results) {
          var doc = results[0];
          if (!doc || !doc.bytes) return null;
          return callService("open", {
            base64: toBase64(doc.bytes),
            fileName: doc.name,
            locale: results[1],
          }).then(function (data) {
            sessionId = data.file.sessionId;
            return data.file;
          });
        });
      },

      readWorkbookRange: function (request) {
        return callService("read-range", { request: request }).then(pluck);
      },
      readWorkbookFormulas: function (request) {
        return callService("read-formulas", { request: request }).then(pluck);
      },
      recalcWorkbook: function (request) {
        return callService("recalc", { request: request }).then(pluck);
      },
      readWorkbookMedia: function (request) {
        return callService("read-media", { request: request }).then(pluck);
      },
      readPivotDefinition: function (request) {
        return callService("read-pivot", { request: request }).then(pluck);
      },

      /**
       * Bilder von einem lokalen Pfad. Es gibt im Browser keine solchen Pfade,
       * und die Antwort kennt keine Leerform (mediaType und base64 sind
       * Pflicht) — deshalb ein klarer Fehler statt einer erfundenen Antwort.
       */
      readLocalImage: function () {
        notify("unsupported", { feature: "sheets.readLocalImage" });
        return Promise.reject(new Error("Bilder von der Festplatte gibt es hier nicht."));
      },

      /**
       * Speichern: der Server setzt die Arbeitsmappe zusammen, die Hülle legt
       * die Bytes im Dokumentenspeicher ab. Danach führt der Server eine
       * frische Sitzung über der gespeicherten Datei — die alte lieferte noch
       * den Stand von davor.
       */
      saveWorkbookEdits: function (request) {
        if (!sessionId) return Promise.resolve({ canceled: true });
        return callService("save", { request: request }).then(function (data) {
          sessionId = data.file.sessionId;
          return call("writeBytes", { base64: data.base64 }).then(function () {
            // Die Antwort ist streng geprüft: base64 darf nicht mit zurück.
            return {
              canceled: false,
              file: data.file,
              touchedEntries: data.touchedEntries,
            };
          });
        });
      },

      closeWorkbook: function (id) {
        var target = id || sessionId;
        if (!target) return Promise.resolve();
        if (target === sessionId) sessionId = null;
        return callService("close", { sessionId: target }).then(function () {
          return undefined;
        });
      },

      /** Absturzkopien schreiben in Electrons userData; hier versioniert das ERP. */
      writeWorkbookRecovery: function () {
        return Promise.resolve({ ok: false });
      },
      /** Umbenennen führt die Hülle, nicht der Editor. */
      autoRenameWorkbook: function () {
        return Promise.resolve({ renamed: false });
      },
      onWorkbookRenamed: function (handler) {
        return on("renamed", handler);
      },
      notifyPendingEdits: function (count) {
        notify("dirty", { dirty: typeof count === "number" && count > 0 });
      },
      onCloseSaveRequest: function (handler) {
        return on("closeSave", handler);
      },
      reportCloseSaveResult: function (ok) {
        notify("closeSaveResult", { ok: ok === true });
      },
      exportPdf: function () {
        window.print();
        return Promise.resolve({ canceled: true });
      },
      openExternal: function (url) {
        window.open(url, "_blank", "noopener");
        return Promise.resolve();
      },
      onMenuAction: function (handler) {
        return on("menu", function (payload) {
          handler(payload && payload.command);
        });
      },
      /** Bildschirmaufnahme gibt es im Browser nicht — 'denied' ist die gültige Form. */
      captureScreenSources: function () {
        return Promise.resolve({ status: "denied", sources: [] });
      },
      captureScreenSource: function () {
        return Promise.resolve(null);
      },
    });

    expose("desktopApi", withFallback(api, "sheets"));
    expose("projectApi", withFallback(projectApi(), "project"));
  }

  function pluck(data) {
    return data ? data.result : null;
  }

  /* ------------------------------------------------------------------- Slides */

  /**
   * Slides hält Foliemodell und Rendering nicht im Renderer: der Renderer
   * schickt Bearbeitungsschritte (editText, addSlide, setSlideLayout) an den
   * Electron-Hauptprozess und bekommt neu gerenderte Folien zurück. In EasyERP
   * läuft jener Hauptprozess auf dem Server hinter /api/office/slides
   * (siehe src/app/api/office/slides/route.ts).
   *
   * Die Zuordnung „Methode → Kanal" liefert slides-channels.js, abgeleitet aus
   * GenOffices Preload-Datei. Sie steht als Skript vor dieser Datei im Dokument,
   * denn window.slidesApi muss fertig sein, bevor der Renderer startet.
   */
  function installSlides() {
    var SLIDES_ROUTE = "/api/office/slides";
    var channels = window.__genofficeSlidesChannels || {};
    var sessionId = null;
    /** Letzte bekannte Foliengröße in Renderer-Pixeln (nach dem Öffnen). */
    var slideWidthPx = 1280;
    var slideHeightPx = 720;
    /** Abonnenten der Ereignisse, die der Hauptprozess von sich aus schickt. */
    var subscribers = Object.create(null);

    function rememberSlideSize(open) {
      var first = open && open.slides && open.slides[0];
      if (first && first.widthPx && first.heightPx) {
        slideWidthPx = first.widthPx;
        slideHeightPx = first.heightPx;
      }
    }

    function callService(action, payload) {
      var body = assign({ action: action }, payload || {});
      if (sessionId && !body.sessionId) body.sessionId = sessionId;
      return window
        .fetch(SLIDES_ROUTE, {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(body),
        })
        .then(function (response) {
          return response.json().then(
            function (data) {
              if (response.ok) return data;
              throw new Error((data && data.error) || "Folien-Dienst nicht erreichbar.");
            },
            function () {
              throw new Error("Folien-Dienst nicht erreichbar.");
            },
          );
        });
    }

    /** Ereignisse des Hauptprozesses an die Abonnenten weitergeben. */
    function dispatch(events) {
      for (var i = 0; i < (events || []).length; i += 1) {
        var event = events[i];
        var handlers = subscribers[event.channel] || [];
        for (var j = 0; j < handlers.length; j += 1) {
          try {
            handlers[j].apply(null, event.args || []);
          } catch (error) {
            console.error("[genoffice-bridge] Folien-Ereignis " + event.channel, error);
          }
        }
      }
    }

    function invokeChannel(channel, args) {
      if (!sessionId) return Promise.resolve(null);
      return callService("invoke", { channel: channel, args: args }).then(function (data) {
        dispatch(data.events);
        return data.result;
      });
    }

    /** Die Präsentation aus der Hülle holen und auf dem Server öffnen. */
    function openFromShell(fitWidthPx) {
      return call("readDocument").then(function (doc) {
        if (!doc || !doc.bytes) return null;
        return callService("open", {
          base64: toBase64(doc.bytes),
          fileName: doc.name,
          fitWidthPx: fitWidthPx || 1280,
        }).then(function (data) {
          sessionId = data.sessionId;
          rememberSlideSize(data.open);
          return data.open;
        });
      });
    }

    /*
     * Alles, was GenOffice an Kanälen kennt, wird durchgereicht. Der Dienst
     * entscheidet, was er annimmt: Dateidialoge, Drucken, Präsentationsmodus und
     * KI sind dort abgewiesen und landen hier als gemeldeter Leerlauf.
     *
     * slides:insert-* öffnet im Desktop einen Dateidialog. Der Dienst weist den
     * Kanal ab (sonst läse der Server beliebige Pfade); ohne eigene Behandlung
     * käme POST /api/office/slides mit 500 zurück. Bild einfügen liegt deshalb
     * unten an insertImage, nicht in dieser Abbildung.
     */
    var mapped = Object.create(null);
    Object.keys(channels).forEach(function (method) {
      var channel = channels[method].channel;
      if (channel.indexOf("slides:") !== 0) return;
      if (channel.indexOf("slides:insert-") === 0) return;
      mapped[method] = function () {
        var args = Array.prototype.slice.call(arguments);
        return invokeChannel(channel, args).catch(function () {
          return null;
        });
      };
    });

    var api = assign(shellApi(), aiApi(), mapped, {
      /** Im Desktop stünde hier ein Dateidialog; hier liegt die Datei in der Hülle. */
      openPptx: function (fitWidthPx) {
        return openFromShell(fitWidthPx);
      },
      openPptxPath: function (_path, fitWidthPx) {
        return openFromShell(fitWidthPx);
      },
      consumePendingOpen: function (fitWidthPx) {
        return openFromShell(fitWidthPx);
      },
      newBlank: function (fitWidthPx) {
        return openFromShell(fitWidthPx);
      },

      /**
       * Im Desktop öffnet slides:insert-image einen Dateidialog auf der Platte.
       * Hier wählt der Browser die Datei, der Dienst bekommt nur die Bytes.
       */
      insertImage: function (slideIndex, fitWidthPx) {
        return pickLocalFile("image/png,image/jpeg,image/gif,image/webp,image/bmp,.tif,.tiff").then(
          function (file) {
            if (!file) return null;
            var ext = imageExtension(file.name, file.type);
            var base64 = toBase64(file.bytes);
            return imageNaturalSize(file.bytes, file.type).then(function (natural) {
              var box = placeInsertedImage(natural, {
                widthPx: slideWidthPx || fitWidthPx || 1280,
                heightPx:
                  slideHeightPx || Math.round(((slideWidthPx || fitWidthPx || 1280) * 9) / 16),
              });
              return invokeChannel("slides:add-image-bytes", [
                {
                  slideIndex: slideIndex,
                  base64: base64,
                  ext: ext,
                  xPx: box.xPx,
                  yPx: box.yPx,
                  wPx: box.wPx,
                  hPx: box.hPx,
                  fitWidthPx: fitWidthPx,
                  name: file.name,
                },
              ]).catch(function () {
                return null;
              });
            });
          },
        );
      },

      /**
       * Speichern heißt hier: der Dienst schreibt die pptx und gibt die Bytes
       * zurück, die Hülle legt sie im Dokumentenspeicher ab. Der Renderer
       * erwartet dazu die neu gebauten Folien.
       */
      save: function () {
        if (!sessionId) return Promise.resolve({ ok: false, error: "no file open" });
        return callService("save", {}).then(function (data) {
          if (!data.ok) return { ok: false, error: data.error };
          return call("writeBytes", {
            name: data.fileName,
            base64: data.base64,
          }).then(function () {
            return { ok: true, path: data.fileName, slides: data.slides };
          });
        });
      },
      saveAs: function () {
        return api.save();
      },

      /** Ganzbild, Schriften und Bildschirmaufnahme gehören in den Browser. */
      setShowFullScreen: function () {
        return Promise.resolve();
      },
      privateFontFaces: function () {
        return Promise.resolve([]);
      },
      privateFontData: function () {
        return Promise.resolve(null);
      },
      exportPdf: function () {
        window.print();
        return Promise.resolve({ canceled: true });
      },
      printSlides: function () {
        window.print();
        return Promise.resolve({ ok: true });
      },

      /**
       * Über diesen Weg stößt die Hülle das Speichern an: sie schickt das
       * Ereignis „menu" mit dem Befehl „save", der Renderer ruft daraufhin
       * slidesApi.save() (App.tsx: onMenuCommand).
       */
      onMenuCommand: function (handler) {
        return on("menu", function (payload) {
          handler(payload && payload.command);
        });
      },

      /** Ereignisse des Hauptprozesses: Verlauf, Umbenennen, Schließen-Abfrage. */
      onHistoryChanged: function (handler) {
        return subscribe("slides:history-changed", handler);
      },
      onOpened: function (handler) {
        return subscribe("slides:opened", handler);
      },
      onRenamed: function (handler) {
        return subscribe("slides:renamed", handler);
      },
    });

    function subscribe(channel, handler) {
      var list = subscribers[channel] || (subscribers[channel] = []);
      list.push(handler);
      return function () {
        var index = list.indexOf(handler);
        if (index >= 0) list.splice(index, 1);
      };
    }

    expose("slidesApi", withFallback(api, "slides"));
    expose("desktop", withFallback(attachmentsApi(), "slidesFiles"));
    expose("projectApi", withFallback(projectApi(), "project"));
  }

  /* --------------------------------------------------------------------- Start */

  var installers = {
    docs: installDocs,
    sheets: installSheets,
    slides: installSlides,
    pdf: installPdf,
    markdown: installMarkdown,
  };

  var install = installers[APP];
  if (!install) {
    console.error("[genoffice-bridge] Unbekannte App: " + APP);
    return;
  }
  install();

  /*
   * Fehler im Renderer sollen nicht still als weiße Fläche enden — die Hülle
   * kann dann auf ihren eigenen Editor zurückfallen.
   */
  window.addEventListener("error", function (event) {
    notify("error", { message: event.message || "Renderer-Fehler" });
  });
  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason;
    notify("error", { message: (reason && reason.message) || "Unbehandelte Rejection" });
  });

  if (window.parent === window) {
    goHostless();
  } else {
    post({ kind: "ready" });
    // Antwortet die Hülle nicht, darf der Renderer nicht in bootstrap() hängen.
    window.setTimeout(goHostless, 4000);
  }

  /*
   * Zwei-Finger-Zoom nur auf die Dokumentfläche, nicht aufs Ribbon.
   * `transform` statt CSS-zoom: iOS skaliert `zoom` oft nur nach oben.
   * Doppeltipp setzt auf 1× zurück.
   */
  (function installDocumentPinchZoom() {
    if (typeof window.matchMedia !== "function" || !window.matchMedia("(max-width: 767px)").matches) {
      return;
    }

    var SELECTORS = [
      ".editor-scroll",
      ".spreadsheet",
      ".pdf-body",
      ".stage-wrap",
      ".workbook-area",
    ];

    function findSurface() {
      for (var i = 0; i < SELECTORS.length; i++) {
        var found = document.querySelector(SELECTORS[i]);
        if (found) return found;
      }
      return null;
    }

    function attach(el) {
      if (!el || el.getAttribute("data-erp-pinch") === "1") return;
      el.setAttribute("data-erp-pinch", "1");
      el.style.touchAction = "pan-x pan-y";
      var scale = 1;
      var start = null;
      var lastTap = 0;

      function dist(touches) {
        if (touches.length < 2) return 0;
        var a = touches[0];
        var b = touches[1];
        return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      }

      function apply(next) {
        scale = Math.min(3, Math.max(0.5, next));
        el.style.transformOrigin = "0 0";
        el.style.transform = "scale(" + scale + ")";
      }

      el.addEventListener(
        "touchstart",
        function (event) {
          if (event.touches.length === 1) {
            var now = Date.now();
            if (now - lastTap < 280 && scale !== 1) {
              event.preventDefault();
              apply(1);
            }
            lastTap = now;
          }
          if (event.touches.length < 2) return;
          start = { dist: dist(event.touches), scale: scale };
        },
        { passive: false, capture: true },
      );
      el.addEventListener(
        "touchmove",
        function (event) {
          if (event.touches.length < 2 || !start) return;
          event.preventDefault();
          apply(start.scale * (dist(event.touches) / Math.max(start.dist, 1)));
        },
        { passive: false, capture: true },
      );
      el.addEventListener(
        "touchend",
        function (event) {
          if (event.touches.length < 2) start = null;
        },
        { capture: true },
      );
    }

    var observer = null;

    function boot() {
      var el = findSurface();
      if (!el) return;
      attach(el);
      if (observer) observer.disconnect();
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot);
    } else {
      boot();
    }
    window.setTimeout(boot, 800);
    window.setTimeout(boot, 2500);

    if (typeof MutationObserver === "function") {
      observer = new MutationObserver(boot);
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  })();
})();
