/**
 * EasyERP Node-RED settings.
 *
 * Wird read-only nach /data/settings.js gemountet. Der Editor ist NUR über den
 * EasyERP-Auth-Reverse-Proxy (/api/automations/*) erreichbar — der Container
 * bindet ausschließlich an Loopback des Hosts. Deshalb ist hier kein adminAuth
 * konfiguriert: Authentifizierung + Admin-Rollenprüfung übernimmt die App.
 */
module.exports = {
  flowFile: "flows.json",
  flowFilePretty: true,

  // Credentials-Verschlüsselung: stabiler Schlüssel aus dem Container-ENV
  // (von EasyERP generiert und in data/runtime-config.json persistiert).
  credentialSecret: process.env.NODERED_CREDENTIAL_SECRET,

  uiPort: process.env.PORT || 1880,
  uiHost: "0.0.0.0",

  // Härtung: exec-Node deaktivieren (keine Shell im Container aus Flows heraus).
  nodesExcludes: ["75-exec.js"],

  // Function-Nodes: keine dynamischen externen Module (kein npm-Nachladen).
  functionExternalModules: false,
  functionTimeout: 30,

  // Editor hinter Reverse-Proxy; relative Asset-Pfade bleiben erhalten.
  httpAdminRoot: "/",
  httpNodeRoot: "/hooks",

  // Telemetrie/Extern-Zugriffe minimieren.
  externalModules: {
    autoInstall: false,
    palette: { allowInstall: false, allowUpload: false },
    modules: { allowInstall: false },
  },
  diagnostics: { enabled: true, ui: false },

  editorTheme: {
    page: { title: "Simplave Automationen" },
    header: { title: "Simplave Automationen", url: false },
    palette: { editable: false },
    projects: { enabled: false },
    tours: false,
  },

  logging: {
    console: { level: "info", metrics: false, audit: true },
  },

  runtimeState: { enabled: true, ui: true },
};
