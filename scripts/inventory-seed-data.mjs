/**
 * Inventory seed catalog for Nordbau test tenant (construction company mix).
 * Categories → articles → stock placements across warehouses.
 */

export const INVENTORY_CATEGORIES = [
  { code: "IT", name: "IT & Kommunikation" },
  { code: "FAHR", name: "Fuhrpark & Dienstwagen" },
  { code: "WERK", name: "Werkzeug & Maschinen" },
  { code: "BAU", name: "Baustoffe & Schüttgut" },
  { code: "SCHRAUB", name: "Schrauben & Befestigung" },
  { code: "PSA", name: "PSA & Arbeitskleidung" },
  { code: "BUERO", name: "Büro & Verbrauch" },
  { code: "ELEKTRO", name: "Elektro & Installation" },
  { code: "ENT", name: "Entsorgung & Hilfsmittel" },
];

export const INVENTORY_WAREHOUSES = [
  { code: "MAIN", name: "Hauptlager Hamburg", location: "Elbchaussee 142, 22763 Hamburg", is_default: true },
  { code: "BAU-HH", name: "Baustellenlager Klinikum Eppendorf", location: "Martinistraße 52, Hamburg — BV-2025-003", is_default: false },
  { code: "BAU-LB", name: "Baustellenlager Lübeck-Süd", location: "Königstraße 21, Lübeck — BV-2025-014", is_default: false },
  { code: "WERK-AUS", name: "Werkzeugausgabe Bauhof Norderstedt", location: "Gutenbergring 38, Norderstedt", is_default: false },
  { code: "IT-FUHRP", name: "IT & Fuhrpark Verwaltung", location: "Zentrale Hamburg — Gerätepool", is_default: false },
  { code: "SCHUETT", name: "Schüttgut & Betonzuschlag", location: "Bauhof Norderstedt — Freilager", is_default: false },
];

/** purchase/sales in EUR; min_stock for alerts */
export const INVENTORY_ARTICLES = [
  // IT
  { no: "ART-IT-001", cat: "IT", name: "Apple iPhone 15 Pro — Diensthandy", unit: "Stk", barcode: "4006381333931", purchase: 899, sales: 0, min: 2, status: "active", desc: "Gerätepool Bauleitung / Poliere" },
  { no: "ART-IT-002", cat: "IT", name: "Samsung Galaxy A54 — Baustellenhandy", unit: "Stk", barcode: "8806095048123", purchase: 329, sales: 0, min: 5, status: "active", desc: "Robustes Smartphone Außendienst" },
  { no: "ART-IT-003", cat: "IT", name: "Lenovo ThinkPad T14 Gen 4", unit: "Stk", barcode: "0196218852144", purchase: 1249, sales: 0, min: 3, status: "active" },
  { no: "ART-IT-004", cat: "IT", name: "Dell Latitude 5540", unit: "Stk", barcode: "5397184567120", purchase: 1189, sales: 0, min: 2, status: "active" },
  { no: "ART-IT-005", cat: "IT", name: 'Apple iPad Pro 11" — Bauleitung', unit: "Stk", barcode: "194253474821", purchase: 999, sales: 0, min: 2, status: "active" },
  { no: "ART-IT-006", cat: "IT", name: "LAN-Patchkabel Cat6 5 m", unit: "Stk", barcode: "4250123456789", purchase: 8.5, sales: 15, min: 20, status: "active" },
  { no: "ART-IT-007", cat: "IT", name: "USB-C Dockingstation", unit: "Stk", purchase: 189, sales: 0, min: 4, status: "active" },
  { no: "ART-IT-008", cat: "IT", name: "Laserdrucker Toner TN-2420", unit: "Stk", purchase: 72, sales: 95, min: 6, status: "active" },
  // Fuhrpark
  { no: "ART-FZ-001", cat: "FAHR", name: "VW Transporter T6.1 — HH-NB 401", unit: "Stk", purchase: 38500, sales: 0, min: 1, status: "active", desc: "Fuhrparkfahrzeug Hochbau" },
  { no: "ART-FZ-002", cat: "FAHR", name: "Mercedes Sprinter 316 CDI — HH-NB 512", unit: "Stk", purchase: 45200, sales: 0, min: 1, status: "active" },
  { no: "ART-FZ-003", cat: "FAHR", name: "BMW 320d — Dienstwagen GF", unit: "Stk", purchase: 48900, sales: 0, min: 1, status: "active" },
  { no: "ART-FZ-004", cat: "FAHR", name: "Ford Ranger Wildtrak — Bauleitung", unit: "Stk", purchase: 52800, sales: 0, min: 1, status: "active" },
  { no: "ART-FZ-005", cat: "FAHR", name: "Gabelstapler Miete Still RX20 (Monat)", unit: "Monat", purchase: 890, sales: 1200, min: 0, status: "active" },
  { no: "ART-FZ-006", cat: "FAHR", name: "Anhänger 3,5 t — Pritsche", unit: "Stk", purchase: 6200, sales: 0, min: 2, status: "inactive", desc: "Außer Betrieb — HU abgelaufen" },
  // Werkzeug
  { no: "ART-WZ-001", cat: "WERK", name: "Bosch GBH 2-28 F Professional Bohrhammer", unit: "Stk", barcode: "3165140881234", purchase: 289, sales: 0, min: 8, status: "active" },
  { no: "ART-WZ-002", cat: "WERK", name: "Makita GA5030 Winkelschleifer 125 mm", unit: "Stk", purchase: 119, sales: 0, min: 10, status: "active" },
  { no: "ART-WZ-003", cat: "WERK", name: "Hilti TE 6-A36 Bohrhammer", unit: "Stk", purchase: 649, sales: 0, min: 4, status: "active" },
  { no: "ART-WZ-004", cat: "WERK", name: "Aluminium-Wasserwaage 120 cm", unit: "Stk", purchase: 45, sales: 0, min: 15, status: "active" },
  { no: "ART-WZ-005", cat: "WERK", name: "Steckschlüsselsatz 1/2\" 32-teilig", unit: "Set", purchase: 189, sales: 0, min: 3, status: "active" },
  { no: "ART-WZ-006", cat: "WERK", name: "Rührwerk MX 1000/2 E", unit: "Stk", purchase: 549, sales: 0, min: 2, status: "active" },
  { no: "ART-WZ-007", cat: "WERK", name: "Betonvibrationsnadel 45 mm", unit: "Stk", purchase: 320, sales: 0, min: 3, status: "disposed", desc: "Defekt — ausgemustert" },
  // Baustoffe
  { no: "ART-BS-001", cat: "BAU", name: "Portlandzement CEM I 42,5 R — 25 kg", unit: "Sack", barcode: "4005556123456", purchase: 7.8, sales: 11.5, min: 200, status: "active" },
  { no: "ART-BS-002", cat: "BAU", name: "Mauermörtel MG IIa — 25 kg", unit: "Sack", purchase: 5.2, sales: 8.9, min: 150, status: "active" },
  { no: "ART-BS-003", cat: "BAU", name: "Kies 0/32 — BigBag 1 t", unit: "t", purchase: 28, sales: 42, min: 40, status: "active" },
  { no: "ART-BS-004", cat: "BAU", name: "Bewehrungsstahl B500B Ø 12 mm", unit: "t", purchase: 780, sales: 920, min: 5, status: "active" },
  { no: "ART-BS-005", cat: "BAU", name: "OSB-Platte 22 mm 1250×2500", unit: "Stk", purchase: 24.5, sales: 36, min: 80, status: "active" },
  { no: "ART-BS-006", cat: "BAU", name: "Frischbeton C25/30 — m³ (Abholung)", unit: "m³", purchase: 98, sales: 135, min: 0, status: "active", desc: "Abrechnung über Betonwerk-Lieferschein" },
  // Schrauben — viele Kleinteile
  { no: "ART-SC-001", cat: "SCHRAUB", name: "Senkkopf-Schraube 6×80 verzinkt", unit: "Karton", purchase: 42, sales: 68, min: 25, status: "active", desc: "500 Stk/Karton" },
  { no: "ART-SC-002", cat: "SCHRAUB", name: "Betonschraube FBS 10×130", unit: "Karton", purchase: 89, sales: 125, min: 15, status: "active", desc: "100 Stk/Karton" },
  { no: "ART-SC-003", cat: "SCHRAUB", name: "Unterlegscheibe M10 DIN 125", unit: "Karton", purchase: 18, sales: 29, min: 30, status: "active", desc: "1000 Stk/Karton" },
  { no: "ART-SC-004", cat: "SCHRAUB", name: "Spax T-STAR plus 5×50", unit: "Karton", purchase: 56, sales: 79, min: 20, status: "active" },
  { no: "ART-SC-005", cat: "SCHRAUB", name: "Dübel Fischer SX 10×50", unit: "Karton", purchase: 34, sales: 52, min: 25, status: "active" },
  { no: "ART-SC-006", cat: "SCHRAUB", name: "Sechskantschraube M12×120 8.8", unit: "Karton", purchase: 112, sales: 148, min: 10, status: "active" },
  { no: "ART-SC-007", cat: "SCHRAUB", name: "Gewindestange M10×1000", unit: "Stk", purchase: 4.5, sales: 7.2, min: 100, status: "active" },
  { no: "ART-SC-008", cat: "SCHRAUB", name: "Nagelplatten NP 100×100", unit: "Stk", purchase: 2.1, sales: 3.8, min: 500, status: "active" },
  // PSA
  { no: "ART-PSA-001", cat: "PSA", name: "Schutzhelm EN397 — orange", unit: "Stk", purchase: 12.5, sales: 0, min: 40, status: "active" },
  { no: "ART-PSA-002", cat: "PSA", name: "Sicherheitsschuhe S3 — Gr. 42", unit: "Paar", purchase: 89, sales: 0, min: 12, status: "active" },
  { no: "ART-PSA-003", cat: "PSA", name: "Warnweste EN ISO 20471 — XL", unit: "Stk", purchase: 6.8, sales: 0, min: 50, status: "active" },
  { no: "ART-PSA-004", cat: "PSA", name: "Gehörschutz Kapselgehörschutz", unit: "Stk", purchase: 18, sales: 0, min: 30, status: "active" },
  { no: "ART-PSA-005", cat: "PSA", name: "Schnittschutzhandschuhe Level 5", unit: "Paar", purchase: 14.5, sales: 0, min: 60, status: "active" },
  // Büro
  { no: "ART-BU-001", cat: "BUERO", name: "Kopierpapier A4 80 g/m² — Palette", unit: "Pal", purchase: 189, sales: 0, min: 2, status: "active" },
  { no: "ART-BU-002", cat: "BUERO", name: "Toner HP 83A schwarz", unit: "Stk", purchase: 68, sales: 0, min: 4, status: "active" },
  { no: "ART-BU-003", cat: "BUERO", name: "Erste-Hilfe-Koffer DIN 13157", unit: "Stk", purchase: 45, sales: 0, min: 5, status: "active" },
  // Elektro
  { no: "ART-EL-001", cat: "ELEKTRO", name: "NYM-J 3×1,5 mm² — 100 m Ring", unit: "Ring", purchase: 89, sales: 125, min: 8, status: "active" },
  { no: "ART-EL-002", cat: "ELEKTRO", name: "Baustromverteiler 32 A / 4-fach", unit: "Stk", purchase: 420, sales: 580, min: 2, status: "active" },
  { no: "ART-EL-003", cat: "ELEKTRO", name: "LED-Baustrahler 50 W", unit: "Stk", purchase: 35, sales: 55, min: 20, status: "active" },
  // Entsorgung
  { no: "ART-EN-001", cat: "ENT", name: "BigBag für Bauschutt 1 m³", unit: "Stk", purchase: 4.5, sales: 8, min: 100, status: "active" },
  { no: "ART-EN-002", cat: "ENT", name: "Ölbindematte — Rolle 40 m", unit: "Rolle", purchase: 62, sales: 89, min: 5, status: "active" },
];

/**
 * Initial stock: wh=warehouse code, art=article number, qty, reserved optional
 */
export const INVENTORY_STOCK_PLACEMENTS = [
  { wh: "IT-FUHRP", art: "ART-IT-001", qty: 6, reserved: 2 },
  { wh: "IT-FUHRP", art: "ART-IT-002", qty: 14, reserved: 3 },
  { wh: "IT-FUHRP", art: "ART-IT-003", qty: 8, reserved: 1 },
  { wh: "IT-FUHRP", art: "ART-IT-004", qty: 5 },
  { wh: "IT-FUHRP", art: "ART-IT-005", qty: 4, reserved: 1 },
  { wh: "IT-FUHRP", art: "ART-IT-006", qty: 45 },
  { wh: "IT-FUHRP", art: "ART-IT-007", qty: 7 },
  { wh: "IT-FUHRP", art: "ART-FZ-001", qty: 1 },
  { wh: "IT-FUHRP", art: "ART-FZ-002", qty: 1 },
  { wh: "IT-FUHRP", art: "ART-FZ-003", qty: 1 },
  { wh: "IT-FUHRP", art: "ART-FZ-004", qty: 1 },
  { wh: "WERK-AUS", art: "ART-WZ-001", qty: 22, reserved: 4 },
  { wh: "WERK-AUS", art: "ART-WZ-002", qty: 18 },
  { wh: "WERK-AUS", art: "ART-WZ-003", qty: 6, reserved: 2 },
  { wh: "WERK-AUS", art: "ART-WZ-004", qty: 28 },
  { wh: "WERK-AUS", art: "ART-WZ-005", qty: 4 },
  { wh: "WERK-AUS", art: "ART-WZ-006", qty: 3 },
  { wh: "MAIN", art: "ART-PSA-001", qty: 85 },
  { wh: "MAIN", art: "ART-PSA-002", qty: 8, reserved: 2 },
  { wh: "MAIN", art: "ART-PSA-003", qty: 120 },
  { wh: "MAIN", art: "ART-PSA-004", qty: 45 },
  { wh: "MAIN", art: "ART-PSA-005", qty: 90 },
  { wh: "MAIN", art: "ART-BU-001", qty: 3 },
  { wh: "MAIN", art: "ART-BU-002", qty: 6 },
  { wh: "MAIN", art: "ART-BU-003", qty: 8 },
  { wh: "MAIN", art: "ART-SC-001", qty: 42 },
  { wh: "MAIN", art: "ART-SC-003", qty: 38 },
  { wh: "MAIN", art: "ART-SC-004", qty: 22 },
  { wh: "MAIN", art: "ART-SC-005", qty: 30 },
  { wh: "SCHUETT", art: "ART-BS-001", qty: 380 },
  { wh: "SCHUETT", art: "ART-BS-002", qty: 210 },
  { wh: "SCHUETT", art: "ART-BS-003", qty: 28 },
  { wh: "SCHUETT", art: "ART-BS-004", qty: 12 },
  { wh: "BAU-HH", art: "ART-BS-005", qty: 65, reserved: 10 },
  { wh: "BAU-HH", art: "ART-BS-006", qty: 0, reserved: 0 },
  { wh: "BAU-HH", art: "ART-SC-002", qty: 8, reserved: 3 },
  { wh: "BAU-HH", art: "ART-SC-006", qty: 4 },
  { wh: "BAU-HH", art: "ART-EL-002", qty: 2, reserved: 1 },
  { wh: "BAU-HH", art: "ART-EL-003", qty: 14 },
  { wh: "BAU-HH", art: "ART-EN-001", qty: 55 },
  { wh: "BAU-LB", art: "ART-BS-005", qty: 48 },
  { wh: "BAU-LB", art: "ART-BS-004", qty: 3, reserved: 1 },
  { wh: "BAU-LB", art: "ART-SC-007", qty: 180 },
  { wh: "BAU-LB", art: "ART-SC-008", qty: 420 },
  { wh: "BAU-LB", art: "ART-EL-001", qty: 5 },
  { wh: "BAU-LB", art: "ART-PSA-001", qty: 25 },
  { wh: "BAU-LB", art: "ART-EN-002", qty: 2 },
];

/** Transfer: from → to, article, qty */
export const INVENTORY_TRANSFERS = [
  { from: "MAIN", to: "BAU-HH", art: "ART-SC-002", qty: 8, note: "Schrauben für Schalung Bauteil C" },
  { from: "WERK-AUS", to: "BAU-LB", art: "ART-WZ-001", qty: 3, note: "Bohrhämmer Rohbau Lübeck" },
  { from: "SCHUETT", to: "BAU-HH", art: "ART-BS-001", qty: 120, note: "Zement Baustelle Klinikum" },
];

/** Reservations linked to project codes (optional) */
export const INVENTORY_RESERVATIONS = [
  { wh: "BAU-HH", art: "ART-BS-005", qty: 10, project: "BV-2025-003", note: "OSB für Schalung Ost reserviert" },
  { wh: "BAU-HH", art: "ART-SC-002", qty: 3, project: "BV-2025-003", note: "Betonschrauben Schalung C" },
  { wh: "BAU-LB", art: "ART-BS-004", qty: 1, project: "BV-2025-014", note: "Bewehrung Decke EG" },
  { wh: "WERK-AUS", art: "ART-WZ-003", qty: 2, project: "BV-2025-014", note: "Hilti für Kernbohrungen" },
  { wh: "IT-FUHRP", art: "ART-IT-002", qty: 2, note: "Neue Poliere — noch nicht ausgegeben" },
];

/** Stock counts for UI testing */
export const INVENTORY_STOCK_COUNTS = [
  {
    wh: "WERK-AUS",
    status: "draft",
    dateOffset: 0,
    note: "Jahresinventur Werkzeug — Entwurf",
    lines: [],
  },
  {
    wh: "MAIN",
    status: "in_progress",
    dateOffset: -2,
    note: "Stichprobe PSA & Kleinteile",
    lines: [
      { art: "ART-PSA-001", expected: 85, counted: null },
      { art: "ART-SC-001", expected: 42, counted: 40 },
      { art: "ART-SC-005", expected: 30, counted: 30 },
    ],
  },
  {
    wh: "BAU-HH",
    status: "completed",
    dateOffset: -14,
    note: "Baustelleninventur Klinikum — abgeschlossen",
    lines: [
      { art: "ART-EN-001", expected: 50, counted: 55 },
      { art: "ART-EL-003", expected: 12, counted: 12 },
    ],
  },
];
