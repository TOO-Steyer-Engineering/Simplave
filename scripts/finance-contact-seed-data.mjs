/** Shared contact-book seed data (customers, vendors, free contacts). */

/** Firmen-Webseiten — absichtlich nicht bei allen Kunden (ca. 7/10). */
export const CUSTOMER_WEBSITES = {
  SW: "https://www.stadtwerke-hamburg.example",
  LZN: "https://www.lzn-nord.example",
  UKE: "https://www.uke-eppendorf.example",
  HIM: "https://www.hanse-immobilien.example",
  SPA: "https://www.schmidt-partner.example",
  UNI: "https://www.uni-luebeck.example",
  BBR: "https://www.baeckerei-brandt.example",
};

export const CUSTOMER_EXTRA_CONTACTS = {
  SW: [
    { name: "Klaus Werner", email: "k.werner@stadtwerke-hamburg.example", phone: "+49 40 23800-5501", role: "Projektleiter Fernwärme" },
    { name: "Ingrid Saß", email: "i.sass@stadtwerke-hamburg.example", phone: "+49 40 23800-3310", role: "Einkauf Baumaterial" },
  ],
  WBG: [
    { name: "Petra Müller", email: "p.mueller@wbg-altona.example", phone: "+49 40 39901-22", role: "Objektleitung" },
    { name: "Frank Lorenz", email: "f.lorenz@wbg-altona.example", phone: "+49 40 39901-31", role: "Technische Leitung" },
  ],
  LZN: [
    { name: "Sven Hartwig", email: "s.hartwig@lzn-nord.example", phone: "+49 40 5229-401", role: "Logistikleiter" },
    { name: "Yvonne Keller", email: "y.keller@lzn-nord.example", phone: "+49 40 5229-215", role: "Facility Management" },
  ],
  UKE: [
    { name: "Dr. med. Lars Hein", email: "l.hein@uke-eppendorf.example", phone: "+49 40 7410-6100", role: "Bauherrenvertretung" },
    { name: "Simone Arndt", email: "s.arndt@uke-eppendorf.example", phone: "+49 40 7410-5825", role: "Einkauf Medizintechnik" },
  ],
  HIM: [
    { name: "Tobias Greve", email: "t.greve@hanse-immobilien.example", phone: "+49 451 6109-310", role: "Projektleiter Wohnbau" },
    { name: "Melanie Voß", email: "m.voss@hanse-immobilien.example", phone: "+49 451 6109-118", role: "Assistenz Projektleitung" },
  ],
  HBB: [
    { name: "Henning Bolte", email: "h.bolte@hafen-bhv.example", phone: "+49 471 596-520", role: "Leiter Infrastruktur" },
    { name: "Corinna Weiss", email: "c.weiss@hafen-bhv.example", phone: "+49 471 596-418", role: "Vergabestelle" },
  ],
  SPA: [
    { name: "Jonas Schmidt", email: "j.schmidt@schmidt-partner.example", phone: "+49 431 88012-15", role: "Projektarchitekt", website: "https://www.schmidt-partner.example/team" },
    { name: "Lea Hoffmann", email: "l.hoffmann@schmidt-partner.example", phone: "+49 431 88012-19", role: "Assistenz der GF" },
  ],
  EHM: [
    { name: "Anna Meyer", email: "a.meyer@meyer-handel.example", phone: "+49 40 4321-78", role: "Filialleitung Innenstadt" },
    { name: "Paul Richter", email: "p.richter@meyer-handel.example", phone: "+49 40 4321-82", role: "Einkauf" },
  ],
  UNI: [
    { name: "Dr. rer. nat. Felix Braun", email: "f.braun@uni-luebeck.example", phone: "+49 451 3101-5210", role: "Laborbau Koordination", website: "https://www.uni-luebeck.de/forschung" },
    { name: "Silke Wendt", email: "s.wendt@uni-luebeck.example", phone: "+49 451 3101-3105", role: "Haushalt & Beschaffung" },
  ],
  BBR: [
    { name: "Maria Brandt", email: "m.brandt@baeckerei-brandt.example", phone: "+49 4101 5567-14", role: "Filialleitung Pinneberg" },
    { name: "Jonas Brandt", email: "j.brandt@baeckerei-brandt.example", phone: "+49 4101 5567-16", role: "Produktion" },
  ],
};

export const EXTRA_VENDORS = [
  { alias: "STB", name: "Stahlhandel Bremerhaven GmbH", vendor_number: "V-20011", legal_name: "Stahlhandel Bremerhaven GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE145678902", tax_number: "24/512/44102", bank_iban: "DE44500105175432109876", bank_bic: "INGDDEFFXXX", email: "verkauf@stahl-bhv.example", phone: "+49 471 9440-0", contact_name: "Wolfgang Berger", contact_email: "w.berger@stahl-bhv.example", contact_phone: "+49 471 9440-22", contact_role: "Vertrieb Stahl" },
  { alias: "BTS", name: "Betonwerk Tiefstack AG", vendor_number: "V-20012", legal_name: "Betonwerk Tiefstack Aktiengesellschaft", status: "active", payment_terms: "14 Tage netto", vat_id: "DE167890123", tax_number: "27/042/77102", bank_iban: "DE89370400440532013001", bank_bic: "COBADEFFXXX", email: "disposition@beton-tiefstack.example", phone: "+49 40 7511-0", contact_name: "Renate Scholz", contact_email: "r.scholz@beton-tiefstack.example", contact_phone: "+49 40 7511-88", contact_role: "Disposition" },
  { alias: "FEN", name: "Fenster Nord GmbH", vendor_number: "V-20013", legal_name: "Fenster Nord GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE178901234", tax_number: "22/815/55203", bank_iban: "DE12500105170648489891", bank_bic: "INGDDEFFXXX", email: "info@fenster-nord.example", phone: "+49 40 6890-0", contact_name: "Christian Ahrens", contact_email: "c.ahrens@fenster-nord.example", contact_phone: "+49 40 6890-45", contact_role: "Projektabwicklung" },
  { alias: "ISO", name: "Isolierungstechnik Ostsee KG", vendor_number: "V-20014", legal_name: "Isolierungstechnik Ostsee Kommanditgesellschaft", status: "active", payment_terms: "21 Tage netto", vat_id: "DE189012345", tax_number: "21/290/66314", bank_iban: "DE44100500000123456790", bank_bic: "BELADEBEXXX", email: "auftrag@iso-ostsee.example", phone: "+49 451 8801-0", contact_name: "Heike Nordmann", contact_email: "h.nordmann@iso-ostsee.example", contact_phone: "+49 451 8801-33", contact_role: "Auftragsplanung" },
  { alias: "KRA", name: "Kran & Hebetechnik Ahrens GmbH", vendor_number: "V-20015", legal_name: "Kran & Hebetechnik Ahrens GmbH", status: "active", payment_terms: "14 Tage netto", vat_id: "DE190123456", tax_number: "29/118/77425", bank_iban: "DE21500500000098765433", bank_bic: "HELADEFFXXX", email: "vermietung@kran-ahrens.example", phone: "+49 40 5567-0", contact_name: "Dirk Ahrens", contact_email: "d.ahrens@kran-ahrens.example", contact_phone: "+49 40 5567-12", contact_role: "Vermietung & Service" },
  { alias: "MAL", name: "Malerbetrieb Lübeck Schmidt", vendor_number: "V-20016", legal_name: "Malerbetrieb Lübeck Schmidt e.K.", status: "active", payment_terms: "14 Tage netto", vat_id: "DE201234567", tax_number: "21/290/88536", bank_iban: "DE75512108001245126200", bank_bic: "GENODEF1S02", email: "buero@maler-schmidt-lb.example", phone: "+49 451 3300-0", contact_name: "Erik Schmidt", contact_email: "e.schmidt@maler-schmidt-lb.example", contact_phone: "+49 451 3300-8", contact_role: "Geschäftsführung" },
  { alias: "PLA", name: "Planungsgruppe Landschaft Nord", vendor_number: "V-20017", legal_name: "Planungsgruppe Landschaft Nord PartG mbB", status: "active", payment_terms: "30 Tage netto", vat_id: "DE212345678", tax_number: "27/120/99647", bank_iban: "DE60500700100654321988", bank_bic: "DEUTDEFFXXX", email: "projekte@plan-landschaft-nord.example", phone: "+49 40 8891-0", contact_name: "Dr. Ulrike Bastian", contact_email: "u.bastian@plan-landschaft-nord.example", contact_phone: "+49 40 8891-24", contact_role: "Projektleitung" },
  { alias: "ROH", name: "Rohrleitungsbau Hansen GmbH", vendor_number: "V-20018", legal_name: "Rohrleitungsbau Hansen GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE223456789", tax_number: "24/512/10758", bank_iban: "DE93200505501010101011", bank_bic: "HASPDEHHXXX", email: "info@rohr-hansen.example", phone: "+49 40 7901-0", contact_name: "Jürgen Hansen", contact_email: "j.hansen@rohr-hansen.example", contact_phone: "+49 40 7901-55", contact_role: "Bauleitung" },
  { alias: "SEC", name: "Sicherheitstechnik Elbe GmbH", vendor_number: "V-20019", legal_name: "Sicherheitstechnik Elbe GmbH", status: "active", payment_terms: "21 Tage netto", vat_id: "DE234567890", tax_number: "30/410/21869", bank_iban: "DE02120300000000202052", bank_bic: "BYLADEM1001", email: "service@sicherheit-elbe.example", phone: "+49 40 6689-0", contact_name: "Tanja Elbe", contact_email: "t.elbe@sicherheit-elbe.example", contact_phone: "+49 40 6689-40", contact_role: "Service & Wartung" },
  { alias: "TGA", name: "TGA Planung Meier & Co. KG", vendor_number: "V-20020", legal_name: "TGA Planung Meier & Co. KG", status: "active", payment_terms: "30 Tage netto", vat_id: "DE245678901", tax_number: "31/220/32970", bank_iban: "DE89500105175678901235", bank_bic: "INGDDEFFXXX", email: "planung@tga-meier.example", phone: "+49 451 7013-0", contact_name: "Robert Meier", contact_email: "r.meier@tga-meier.example", contact_phone: "+49 451 7013-18", contact_role: "Planungsleitung HLS" },
  { alias: "WAS", name: "Wasserbau Schleswig-Holstein GmbH", vendor_number: "V-20021", legal_name: "Wasserbau Schleswig-Holstein GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE256789012", tax_number: "20/295/44081", bank_iban: "DE27100777770209299701", bank_bic: "NORSDE51XXX", email: "projekte@wasserbau-sh.example", phone: "+49 431 8802-0", contact_name: "Norbert Kiel", contact_email: "n.kiel@wasserbau-sh.example", contact_phone: "+49 431 8802-27", contact_role: "Projektleiter Tiefbau" },
  { alias: "ZIM", name: "Zimmerarbeiten Holzbau Nord", vendor_number: "V-20022", legal_name: "Zimmerarbeiten Holzbau Nord GmbH", status: "active", payment_terms: "14 Tage netto", vat_id: "DE267890123", tax_number: "26/315/55192", bank_iban: "DE44500105175432109877", bank_bic: "INGDDEFFXXX", email: "info@holzbau-nord.example", phone: "+49 4101 7789-0", contact_name: "Friedrich Holst", contact_email: "f.holst@holzbau-nord.example", contact_phone: "+49 4101 7789-11", contact_role: "Werkplanung" },
  { alias: "ENT", name: "Entsorgung & Recycling Nord GmbH", vendor_number: "V-20023", legal_name: "Entsorgung & Recycling Nord GmbH", status: "active", payment_terms: "14 Tage netto", vat_id: "DE278901234", tax_number: "28/210/66203", bank_iban: "DE89370400440532013002", bank_bic: "COBADEFFXXX", email: "disposition@entsorgung-nord.example", phone: "+49 40 7512-0", contact_name: "Stefanie Ortmann", contact_email: "s.ortmann@entsorgung-nord.example", contact_phone: "+49 40 7512-66", contact_role: "Containerdisposition" },
  { alias: "LIC", name: "Licht & Elektro Großhandel", vendor_number: "V-20024", legal_name: "Licht & Elektro Großhandel GmbH", status: "active", payment_terms: "30 Tage netto", vat_id: "DE289012345", tax_number: "23/610/77314", bank_iban: "DE12500105170648489892", bank_bic: "INGDDEFFXXX", email: "vertrieb@licht-elektro.example", phone: "+49 40 4401-0", contact_name: "Oliver Brand", contact_email: "o.brand@licht-elektro.example", contact_phone: "+49 40 4401-77", contact_role: "Key Account Bau" },
  { alias: "SIG", name: "Signa Bauzaun & Baustellensicherung", vendor_number: "V-20025", legal_name: "Signa Bauzaun & Baustellensicherung GmbH", status: "active", payment_terms: "Sofort netto", vat_id: "DE290123456", tax_number: "25/417/88425", bank_iban: "DE44100500000123456791", bank_bic: "BELADEBEXXX", email: "miete@signa-bauzaun.example", phone: "+49 40 5511-0", contact_name: "Kerstin Signa", contact_email: "k.signa@signa-bauzaun.example", contact_phone: "+49 40 5511-33", contact_role: "Mietservice" },
];

export const VENDOR_EXTRA_CONTACTS = {
  HOL: [{ name: "Thomas Reimann", email: "t.reimann@holcim-nord.example", phone: "+49 40 7569-210", role: "Außendienst Baustoffe" }],
  HBN: [{ name: "Silke Wendt", email: "s.wendt@hagebau-nord.example", phone: "+49 4101 3370-18", role: "Großkunden" }],
  GBW: [{ name: "Michael Weber", email: "m.weber@geruestbau-weber.example", phone: "+49 40 6688-20", role: "Bauleiter Gerüst" }],
  EKR: [{ name: "Jan Krause", email: "j.krause@elektro-krause.example", phone: "+49 451 7012-35", role: "Elektroinstallation" }],
  STB: [{ name: "Anke Fischer", email: "a.fischer@stahl-bhv.example", phone: "+49 471 9440-30", role: "Stahlbau Kalkulation" }],
  BTS: [{ name: "Holger Minte", email: "h.minte@beton-tiefstack.example", phone: "+49 40 7511-92", role: "Mischanlagen Leitung" }],
  FEN: [{ name: "Laura Peters", email: "l.peters@fenster-nord.example", phone: "+49 40 6890-50", role: "Montagekoordination" }],
  KRA: [{ name: "Sven Pohl", email: "s.pohl@kran-ahrens.example", phone: "+49 40 5567-18", role: "Kranführer / Einsatzplanung" }],
  ENT: [{ name: "Marco Lehmann", email: "m.lehmann@entsorgung-nord.example", phone: "+49 40 7512-70", role: "Entsorgungsnachweis" }],
  TGA: [{ name: "Ines Vogt", email: "i.vogt@tga-meier.example", phone: "+49 451 7013-22", role: "Ausführungsplanung" }],
};

export const FREE_CONTACTS = [
  { name: "Dipl.-Ing. Claudia Richter", email: "c.richter@architektur-richter.example", phone: "+49 40 2789-4410", role: "Projektarchitektin", organization: "Architekturbüro Richter & Partner", website: "https://architektur-richter.example", notes: "Entwurf BV-2025-016 Parkhaus" },
  { name: "Prof. Dr. Werner Haase", email: "w.haase@statik-nord.example", phone: "+49 40 3344-120", role: "Tragwerksplaner", organization: "Ingenieurbüro Statik Nord GmbH", website: "https://statik-nord.example" },
  { name: "Michaela Köhler", email: "m.koehler@bauaufsicht-hh.example", phone: "+49 40 42854-7120", role: "Bauaufsicht", organization: "Bezirksamt Hamburg-Mitte" },
  { name: "Jens-Ole Frederiksen", email: "j.frederiksen@nordlb.example", phone: "+49 511 361-8842", role: "Firmenkundenberater", organization: "Norddeutsche Landesbank", website: "https://nordlb.example" },
  { name: "Renate Vogel", email: "r.vogel@allianz-bau.example", phone: "+49 40 8800-5512", role: "Bauleistungsversicherung", organization: "Allianz Versicherung AG" },
  { name: "Timo Schäfer", email: "t.schaefer@tiefbau-plan.example", phone: "+49 40 5566-88", role: "Projektleiter Tiefbau", organization: "Planungsbüro Schäfer & Kollegen" },
  { name: "Eva-Maria Lindemann", email: "e.lindemann@denkmalschutz-hh.example", phone: "+49 40 42854-3901", role: "Denkmalschutzbeauftragte", organization: "Freie und Hansestadt Hamburg" },
  { name: "Holger Prinz", email: "h.prinz@geruest-prinz.example", phone: "+49 4101 7788-3", role: "Gerüstmeister (freiberuflich)", organization: "Prinz Gerüsttechnik" },
  { name: "Sandra Wichmann", email: "s.wichmann@messe-hamburg.example", phone: "+49 40 3569-2240", role: "Facility Management", organization: "Hamburg Messe und Congress GmbH" },
  { name: "Dr. Felix Arnhold", email: "f.arnhold@grund-gutachter.example", phone: "+49 40 8900-112", role: "Bausachverständiger", organization: "Sachverständigenbüro Arnhold", website: "https://grund-gutachter.example" },
  { name: "Monika Behrens", email: "m.behrens@sparkasse-hh.example", phone: "+49 40 3570-9012", role: "Baufinanzierung", organization: "Sparkasse Hamburg" },
  { name: "Patrick Olsen", email: "p.olsen@kran-olsen.example", phone: "+49 40 6680-55", role: "Kranführer / Disponent", organization: "Kranvermietung Olsen" },
  { name: "Christine Bauer", email: "c.bauer@notar-bauer.example", phone: "+49 40 3211-770", role: "Notarin", organization: "Notariat Dr. Bauer & Partner" },
  { name: "Uwe Kaminski", email: "u.kaminski@abbruch-kaminski.example", phone: "+49 40 7799-14", role: "Abbruchleiter", organization: "Kaminski Abbruch GmbH (ehem. Partner)" },
  { name: "Lisa Hartmann", email: "l.hartmann@immobilien-hartmann.example", phone: "+49 40 4455-901", role: "Projektentwicklung", organization: "Hartmann Immobilien GmbH" },
  { name: "Georg Meister", email: "g.meister@tga-plan.example", phone: "+49 451 8800-33", role: "TGA-Planer HLS", organization: "Meister TGA Planungsgesellschaft" },
  { name: "Anja Roth", email: "a.roth@steuer-roth.example", phone: "+49 40 2999-440", role: "Steuerberaterin", organization: "Kanzlei Roth & Söhne" },
  { name: "Dieter Franke", email: "d.franke@beton-franke.example", phone: "+49 4106 9900-7", role: "Betonlieferant (Ansprechpartner)", organization: "Franke Transportbeton GmbH" },
  { name: "Nina Großmann", email: "n.grossmann@pr-nordbau.example", phone: "+49 40 2288-550", role: "Presse & Öffentlichkeitsarbeit", organization: "Agentur Großmann PR" },
  { name: "Rainer Stolz", email: "r.stolz@siemens-gebaeude.example", phone: "+49 40 2889-7710", role: "Gebäudeautomation", organization: "Siemens Smart Infrastructure" },
  { name: "Katrin Eller", email: "k.eller@arbeitsschutz-nord.example", phone: "+49 40 5560-221", role: "SiFa-Beauftragte", organization: "Arbeitsschutz Nord e.V." },
  { name: "Marco Lehmann", email: "m.lehmann@container-lehmann.example", phone: "+49 40 3340-18", role: "Baustellenlogistik", organization: "Container Lehmann" },
  { name: "Helga Peters", email: "h.peters@wohnungsbau-hh.example", phone: "+49 40 42825-6010", role: "Vergabestelle", organization: "SAGA GWG" },
  { name: "Volker Jahn", email: "v.jahn@landschaft-jahn.example", phone: "+49 40 8899-44", role: "Landschaftsarchitekt", organization: "Atelier Jahn Landschaftsarchitektur" },
  { name: "Susanne Albrecht", email: "s.albrecht@rechtsanwalt-albrecht.example", phone: "+49 40 3110-880", role: "Rechtsanwältin Baurecht", organization: "Kanzlei Albrecht" },
  { name: "Dr. Karsten Pohl", email: "k.pohl@geotechnik-nord.example", phone: "+49 40 5561-330", role: "Geotechniker", organization: "Geotechnik Nord GmbH", website: "https://geotechnik-nord.example" },
  { name: "Birgit Sonnenberg", email: "b.sonnenberg@amt-pinneberg.example", phone: "+49 4101 212-441", role: "Bauordnungsamt", organization: "Kreis Pinneberg" },
  { name: "Hans-Uwe Dettmann", email: "h.dettmann@schallschutz.example", phone: "+49 40 7788-22", role: "Schallschutzgutachter", organization: "Akustik Dettmann" },
  { name: "Ramona Eichler", email: "r.eichler@facility-pro.example", phone: "+49 40 2299-661", role: "Facility Managerin", organization: "Facility Pro Hamburg" },
  { name: "Torsten Grimm", email: "t.grimm@brandschutz-grimm.example", phone: "+49 40 6677-90", role: "Brandschutzplaner", organization: "Brandschutz Grimm & Partner" },
  { name: "Elke Schumann", email: "e.schumann@messtechnik.example", phone: "+49 451 8803-12", role: "Vermessungsingenieurin", organization: "Messtechnik Schumann" },
  { name: "Philipp Wagner", email: "p.wagner@it-bau.example", phone: "+49 40 4456-778", role: "BIM-Koordinator", organization: "IT Bau Digital GmbH", website: "https://it-bau.example" },
  { name: "Gisela Horn", email: "g.horn@subunternehmer.example", phone: "+49 40 3341-55", role: "Subunternehmer Fliesen", organization: "Fliesen Horn (freier Partner)" },
  { name: "Ottmar Stein", email: "o.stein@betonstein.example", phone: "+49 4106 9911-4", role: "Werkleiter Beton", organization: "Stein Betonwerk" },
  { name: "Judith Kramer", email: "j.kramer@personal-nord.example", phone: "+49 40 2998-120", role: "Personalvermittlung Bau", organization: "Personal Nord GmbH" },
  { name: "Bernd Falk", email: "b.falk@falk-transport.example", phone: "+49 40 5512-44", role: "Schwertransport", organization: "Falk Schwertransporte" },
  { name: "Cornelia Minte", email: "c.minte@energieberater.example", phone: "+49 40 8892-18", role: "Energieberaterin", organization: "Energieberatung Minte" },
  { name: "Steffen Vogt", email: "s.vogt@abbruch-vogt.example", phone: "+49 40 7798-33", role: "Abbruch (Angebotsphase)", organization: "Vogt Abbruch (noch nicht beauftragt)" },
  { name: "Maren Lüdtke", email: "m.luedtke@archiv-bau.example", phone: "+49 40 42855-901", role: "Bauakte / Genehmigung", organization: "Behörde Hamburg-Nord" },
  { name: "Werner Block", email: "w.block@block-consult.example", phone: "+49 451 8804-77", role: "Unternehmensberater", organization: "Block Consult", notes: "Strategieberatung Expansion Lübeck" },
  { name: "Sabine Ortmann", email: "s.ortmann@mediation-bau.example", phone: "+49 40 3111-220", role: "Bau-Mediatorin", organization: "Mediation Bau Hamburg" },
  { name: "Karl-Heinz Brenner", email: "k.brenner@ehem-partner.example", phone: "+49 40 6681-9", role: "Ehem. Nachunternehmer", organization: "Brenner Trockenbau (Projekt 2024)" },
  { name: "Franziska Lehmann", email: "f.lehmann@marketing-bau.example", phone: "+49 40 2289-440", role: "Marketing Bau", organization: "Lehmann Werbeagentur" },
  { name: "Rolf Dietrich", email: "r.dietrich@schotter-dietrich.example", phone: "+49 4101 6633-2", role: "Schotterlieferant", organization: "Dietrich Kies & Schotter" },
];
