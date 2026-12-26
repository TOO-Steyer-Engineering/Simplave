/**
 * Rich demo data for communications & sales modules:
 *   - Mail postbox (inbox/sent/drafts)
 *   - Mail calendar (5-year horizon: past year + next 5 years)
 *   - CRM pipeline (leads, opportunities, activities, competitors)
 *   - Notifications, tasks, reminders
 *   - Company branding + tenant website (Bau-Demo / Nordbau)
 *
 * Idempotent: re-seed removes prior rows for the same natural keys / mailbox.
 */

/** Standard-Konfiguration für den Haupt-Dev-Mandant. */
export const DEFAULT_COMMS_CONFIG = {
  mailbox: "info@nordbau.example",
  mailboxDisplay: "Nordbau Zentrale",
  website: "https://www.nordbau.example",
  brandingDisplay: "Nordbau",
  legalName: "Nordbau Hoch- und Tiefbau GmbH",
  legacyMailboxes: [],
};

/** Konfiguration für die eingebettete Marketing-Webseiten-Demo. */
export const MARKETING_DEMO_COMMS_CONFIG = {
  mailbox: "info@nordbau-demo.de",
  mailboxDisplay: "Nordbau Demo Zentrale",
  website: "https://www.nordbau-demo.de",
  brandingDisplay: "Nordbau Demo",
  legalName: "Nordbau Hoch- und Tiefbau GmbH",
  legacyMailboxes: ["info@nordbau.example"],
};

const CUSTOMER_NUMBERS = {
  SW: "C-10001",
  WBG: "C-10002",
  LZN: "C-10003",
  UKE: "C-10004",
  HIM: "C-10005",
  HBB: "C-10006",
  SPA: "C-10007",
  EHM: "C-10008",
  UNI: "C-10009",
  BBR: "C-10010",
};

/** Lädt Projekte, Angebote und Kunden-Aliase für den Communications-Seed. */
export async function loadCommsSeedContext(client, tenantId) {
  const { rows: projectRows } = await client.query(
    `select id, code from public.projects where tenant_id = $1`,
    [tenantId],
  );
  const projects = Object.fromEntries(projectRows.map((r) => [r.code, r.id]));

  const { rows: offerRows } = await client.query(
    `select id, offer_number from finance.offers where tenant_id = $1`,
    [tenantId],
  );
  const offers = Object.fromEntries(offerRows.map((r) => [r.offer_number, r.id]));

  const { rows: customerRows } = await client.query(
    `select c.id, c.name, c.email, c.customer_number,
            (select cc.email from finance.customer_contacts cc
               where cc.customer_id = c.id and cc.is_primary limit 1) as contact_email,
            (select cc.name from finance.customer_contacts cc
               where cc.customer_id = c.id and cc.is_primary limit 1) as contact_name
       from finance.customers c
      where c.tenant_id = $1`,
    [tenantId],
  );
  const customersByAlias = {};
  for (const c of customerRows) {
    const alias = Object.entries(CUSTOMER_NUMBERS).find(([, num]) => num === c.customer_number)?.[0];
    if (alias) {
      customersByAlias[alias] = {
        id: c.id,
        name: c.name,
        email: c.email,
        contact_email: c.contact_email,
        contact_name: c.contact_name,
      };
    }
  }

  const { rows: invRows } = await client.query(
    `select id, invoice_number from public.finance_invoices
      where tenant_id = $1 order by issue_date desc limit 1`,
    [tenantId],
  );

  return { projects, offers, customersByAlias, latestInvoice: invRows[0] ?? null };
}

/** @param {{ client: import('pg').Client, bump: (k: string) => void, ensureRow: Function, ensureRowFresh: Function, isoDate: (d: Date) => string, isoTs: (d: Date) => string, addDays: (n: number) => Date, NOW: Date }} deps */
export function createCommunicationsCrmSeeder(deps, config = DEFAULT_COMMS_CONFIG) {
  const merged = { ...DEFAULT_COMMS_CONFIG, ...config };
  const MAILBOX = merged.mailbox;
  const MAILBOX_DISPLAY = merged.mailboxDisplay;
  const DEMO_WEBSITE = merged.website;
  const BRANDING_DISPLAY = merged.brandingDisplay;
  const LEGAL_NAME = merged.legalName;
  const LEGACY_MAILBOXES = merged.legacyMailboxes ?? [];

  const { client, bump, ensureRow, ensureRowFresh, isoDate, isoTs, addDays, NOW } = deps;

  const daysAgo = (n, h = 9) => {
    const d = new Date(NOW);
    d.setDate(d.getDate() - n);
    d.setHours(h, (n * 7) % 50 + 5, 0, 0);
    return isoTs(d);
  };
  const daysFromNow = (n, h = 10) => {
    const d = addDays(n);
    d.setHours(h, (n * 11) % 50 + 5, 0, 0);
    return isoTs(d);
  };
  const dateFromNow = (n) => isoDate(addDays(n));

  function senderEmail(name) {
    const slug = String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.|\.$/g, "")
      .slice(0, 28);
    return `${slug || "kontakt"}@anfrage.example`;
  }

  async function cleanupMailbox(tenantId, email) {
    const { rows } = await client.query(
      `select id from mail.email_accounts where tenant_id = $1 and lower(email_address) = lower($2)`,
      [tenantId, email],
    );
    for (const { id: accountId } of rows) {
      await client.query(
        `delete from mail.calendar_event_links where tenant_id = $1 and event_id in (
           select id from mail.calendar_events where account_id = $2
         )`,
        [tenantId, accountId],
      );
      await client.query(
        `delete from mail.calendar_attendees where tenant_id = $1 and event_id in (
           select id from mail.calendar_events where account_id = $2
         )`,
        [tenantId, accountId],
      );
      await client.query(`delete from mail.calendar_events where account_id = $1`, [accountId]);
      await client.query(`delete from mail.contacts where account_id = $1`, [accountId]);
      await client.query(
        `delete from mail.email_entity_links where tenant_id = $1 and message_id in (
           select id from mail.email_messages where account_id = $2
         )`,
        [tenantId, accountId],
      );
      await client.query(
        `delete from mail.email_recipients where tenant_id = $1 and message_id in (
           select id from mail.email_messages where account_id = $2
         )`,
        [tenantId, accountId],
      );
      await client.query(`delete from mail.email_messages where account_id = $1`, [accountId]);
      await client.query(`delete from mail.email_folders where account_id = $1`, [accountId]);
      await client.query(`delete from mail.email_account_members where account_id = $1`, [accountId]);
      await client.query(`delete from mail.email_accounts where id = $1`, [accountId]);
    }
  }

  async function seedCompanyBranding(tenantId) {
    await ensureRowFresh(
      "core",
      "company_branding",
      { tenant_id: tenantId },
      {
        display_name: BRANDING_DISPLAY,
        primary_color: "#0c4a6e",
        secondary_color: "#0369a1",
        accent_color: "#f59e0b",
        gui_scale: "standard",
        show_scrollbars: false,
      },
      "tenant_id",
    );
    if (!merged.preserveTenantIdentity) {
      await ensureRowFresh(
        "public",
        "tenant_settings",
        { tenant_id: tenantId },
        {
          website: DEMO_WEBSITE,
          address_line1: "Lehmweg 12",
          postal_code: "20251",
          city: "Hamburg",
          country: "DE",
          phone: "+49 40 84219-100",
          document_header: `${LEGAL_NAME} · Lehmweg 12 · 20251 Hamburg`,
          document_footer: "Geschäftsführer Michael Brandt · HRB 123456 · Amtsgericht Hamburg",
          primary_color: "#0c4a6e",
        },
        "tenant_id",
      );
    }
    bump("branding.company");
  }

  async function seedMailbox(tenantId, userId, ctx) {
    await cleanupMailbox(tenantId, MAILBOX);

    const accountId = await ensureRow(
      "mail",
      "email_accounts",
      { tenant_id: tenantId, email_address: MAILBOX },
      {
        kind: "shared",
        provider: "imap_smtp",
        display_name: MAILBOX_DISPLAY,
        sync_enabled: false,
        sync_mode: "manual",
        calendar_sync_enabled: true,
        contacts_sync_enabled: true,
        status: "active",
        created_by: userId,
        signature_html:
          `<p>Mit freundlichen Grüßen<br><strong>${LEGAL_NAME}</strong><br>Lehmweg 12 · 20251 Hamburg<br>Tel. +49 40 84219-100 · ` +
          DEMO_WEBSITE +
          "</p>",
      },
    );

    if (userId) {
      await ensureRow(
        "mail",
        "email_account_members",
        { tenant_id: tenantId, account_id: accountId, user_id: userId },
        { role: "owner" },
      );
    }

    const folder = async (role, name, pid, unread, total, sort) =>
      ensureRow(
        "mail",
        "email_folders",
        { tenant_id: tenantId, account_id: accountId, provider_folder_id: pid },
        { role, name, path: name, unread_count: unread, total_count: total, sort_order: sort },
      );

    const cust = (alias) => ctx.customersByAlias?.[alias];
    const proj = (code) => ctx.projects?.[code];
    const inv = ctx.latestInvoice;

    const M = [
      {
        dir: "inbound",
        from: { name: "Stadt Ahrensburg", email: "vergabe@stadt-ahrensburg.example" },
        subj: "Bauanfrage Kita-Neubau – Unterlagen angefordert",
        days: 0,
        read: false,
        flag: true,
        body: "Sehr geehrte Damen und Herren,\n\nüber unsere Webseite haben wir Ihre Referenzen gesehen. Bitte reichen Sie ein Angebot für den Kita-Neubau Ahrensburg ein.\n\nMit freundlichen Grüßen\nVergabestelle Stadt Ahrensburg",
        link: { type: "lead", pick: "Stadt Ahrensburg" },
      },
      {
        dir: "inbound",
        from: cust("HBB") || { name: "Hafenbetrieb Bremerhaven", email: "h.bolte@hafen-bhv.example" },
        subj: "Nachtrag Fernwärmeleitung – Freigabe erbeten",
        days: 0,
        read: false,
        flag: true,
        body: "Sehr geehrte Damen und Herren,\n\nbezüglich BV-2025-011 bitten wir um kurzfristige Freigabe des Nachtrags (Mehraufwand Tiefbau).\n\nMit freundlichen Grüßen\nH. Bolte",
        link: { type: "project", id: proj("BV-2025-011") },
      },
      {
        dir: "inbound",
        from: cust("HIM") || { name: "Hanseatische Immobilien AG", email: "t.greve@hanse-immobilien.example" },
        subj: "Rückfrage zu Rechnung – Zahlungsziel 30 Tage",
        days: 1,
        read: false,
        body: "Guten Tag,\n\nkönnen Sie uns für die letzte Rechnung ein Zahlungsziel von 30 Tagen einräumen?\n\nBeste Grüße\nT. Greve",
        link: inv ? { type: "invoice", id: inv.id } : null,
      },
      {
        dir: "inbound",
        from: { name: "Bewerbung", email: "s.berger@example.com" },
        subj: "Bewerbung als Polier (Hochbau)",
        days: 1,
        read: false,
        body: "Sehr geehrtes Nordbau-Team,\n\nanbei meine Bewerbung als Polier. Über ein Gespräch würde ich mich freuen.\n\nStefan Berger",
      },
      {
        dir: "inbound",
        from: cust("UKE") || { name: "Klinikum Eppendorf", email: "h.scholz@uke-eppendorf.example" },
        subj: "Baustellenprotokoll KW 28 – Erweiterung Bauteil C",
        days: 2,
        read: true,
        body: "Anbei das Protokoll der Baubesprechung. Bitte Prüfung der offenen Punkte 3 und 5.\n\nGruß, H. Scholz",
        link: { type: "project", id: proj("BV-2025-003") },
      },
      {
        dir: "inbound",
        from: { name: "Kesselberg Baustoffe", email: "vertrieb@kesselberg.example" },
        subj: "Lieferavis Betonstahl – Anlieferung Freitag",
        days: 2,
        read: true,
        body: "Guten Tag,\n\nAnlieferung Betonstahl (12 t) Freitag 7–9 Uhr. Bitte Kran bereitstellen.\n\nMfG Kesselberg",
      },
      {
        dir: "inbound",
        from: cust("SW") || { name: "Stadtwerke Hamburg", email: "k.werner@stadtwerke-hamburg.example" },
        subj: "Angebotsanfrage Parkdeck-Sanierung",
        days: 3,
        read: true,
        flag: true,
        body: "Sehr geehrte Damen und Herren,\n\nwir bitten um ein Angebot zur Sanierung unseres Parkdecks (ca. 2.400 m²).\n\nMit freundlichen Grüßen\nK. Werner",
      },
      {
        dir: "inbound",
        from: { name: "Gemeinde Reinbek", email: "bau@reinbek.example" },
        subj: "Anfrage Feuerwehrgerätehaus – Termin Erstgespräch",
        days: 4,
        read: true,
        body: "Guten Tag,\n\nwir möchten einen Termin für ein Erstgespräch zum Neubau Feuerwehrgerätehaus vereinbaren.\n\nGruß Gemeinde Reinbek",
        link: { type: "lead", pick: "Gemeinde Reinbek" },
      },
      {
        dir: "inbound",
        from: { name: "Wohnbau Elbe eG", email: "projekte@wohnbau-elbe.example" },
        subj: "Wohnquartier BA 2 – Kalkulationsunterlagen",
        days: 5,
        read: true,
        body: "Sehr geehrte Damen und Herren,\n\nbitte senden Sie uns die aktualisierte Kalkulation für Bauabschnitt 2.\n\nWohnbau Elbe eG",
        link: { type: "lead", pick: "Wohnbau Elbe" },
      },
      {
        dir: "inbound",
        from: { name: "Techno GmbH", email: "einkauf@techno-gmbh.example" },
        subj: "Anfrage über Website: Bürogebäude-Rohbau",
        days: 6,
        read: true,
        body: "Guten Tag,\n\nwir haben über Ihre Webseite eine Anfrage gestellt. Bitte Rückruf.\n\nTechno GmbH",
        link: { type: "lead", pick: "Techno GmbH" },
      },
      {
        dir: "inbound",
        from: cust("UNI") || { name: "Universität Lübeck", email: "f.braun@uni-luebeck.example" },
        subj: "Universitätsbibliothek – Terminplan Baugrube",
        days: 7,
        read: true,
        body: "Sehr geehrte Damen und Herren,\n\nbitte bestätigen Sie den Termin für den Baustart der Grube.\n\nDr. F. Braun",
        link: { type: "project", id: proj("BV-2026-002") },
      },
      {
        dir: "inbound",
        from: { name: "Parkhausbetrieb Nord GmbH", email: "info@parkhaus-nord.example" },
        subj: "Parkdeck-Sanierung – Vergabeunterlagen",
        days: 8,
        read: true,
        body: "Anbei die Vergabeunterlagen für die Parkdeck-Sanierung.\n\nParkhausbetrieb Nord GmbH",
        link: { type: "lead", pick: "Parkhausbetrieb Nord" },
      },
      {
        dir: "inbound",
        from: { name: "Logistikpark Süd KG", email: "bau@logistikpark-sued.example" },
        subj: "Erweiterung Lagerhalle – Referenzanfrage",
        days: 10,
        read: true,
        body: "Können Sie uns Referenzen für Hallenbau > 5.000 m² zusenden?\n\nLogistikpark Süd KG",
      },
      {
        dir: "inbound",
        from: cust("LZN") || { name: "Logistikzentrum Nord", email: "m.voigt@lzn-nord.example" },
        subj: "Parkhauserweiterung – Freigabe Nachtrag 2",
        days: 12,
        read: true,
        body: "Bitte um Freigabe Nachtrag 2 (Zusatzarbeiten Tiefgarage).\n\nM. Voigt",
        link: { type: "project", id: proj("BV-2025-016") },
      },
      {
        dir: "outbound",
        to: cust("HIM") || { name: "Hanseatische Immobilien AG" },
        subj: "AW: Rückfrage zu Rechnung – Zahlungsziel",
        days: 0,
        read: true,
        body: "Sehr geehrter Herr Greve,\n\ngern gewähren wir das Zahlungsziel von 30 Tagen.\n\nMit freundlichen Grüßen\nNordbau",
      },
      {
        dir: "outbound",
        to: cust("SW") || { name: "Stadtwerke Hamburg AG" },
        subj: "Angebot Parkdeck-Sanierung – Nordbau",
        days: 1,
        read: true,
        body: "Sehr geehrte Damen und Herren,\n\nanbei unser Angebot zur Parkdeck-Sanierung inkl. Bauzeitenplan.\n\nNordbau Vertrieb",
      },
      {
        dir: "outbound",
        to: cust("UKE") || { name: "Klinikum Eppendorf" },
        subj: "Terminbestätigung Abnahme Bauteil C",
        days: 2,
        read: true,
        body: "Guten Tag,\n\nwir bestätigen den Abnahmetermin am kommenden Donnerstag, 10 Uhr.\n\nGruß, Bauleitung Nordbau",
        link: { type: "project", id: proj("BV-2025-003") },
      },
      {
        dir: "outbound",
        to: { name: "Stadt Ahrensburg", email: "vergabe@stadt-ahrensburg.example" },
        subj: "Kita-Neubau Ahrensburg – Unterlagen angefordert",
        days: 3,
        read: true,
        body: "Sehr geehrte Damen und Herren,\n\nvielen Dank für Ihre Anfrage über unsere Webseite. Anbei unsere Referenzliste.\n\nNordbau Vertrieb",
      },
      {
        dir: "outbound",
        to: cust("UNI") || { name: "Universität zu Lübeck" },
        subj: "AN-2026-0012 Universitätsbibliothek – Angebot",
        days: 4,
        read: true,
        body: "Sehr geehrter Herr Dr. Braun,\n\nanbei unser Angebot zur Universitätsbibliothek.\n\nMit freundlichen Grüßen\nNordbau",
        link: ctx.offers?.["AN-2026-0012"] ? { type: "offer", id: ctx.offers["AN-2026-0012"] } : null,
      },
      {
        dir: "outbound",
        to: { name: "Gemeinde Reinbek", email: "bau@reinbek.example" },
        subj: "Terminvorschlag Erstgespräch Feuerwehrgerätehaus",
        days: 5,
        read: true,
        body: "Guten Tag,\n\nwir schlagen Mittwoch, 14 Uhr, in unserer Zentrale vor.\n\nNordbau Vertrieb",
      },
    ];

    const inbound = M.filter((m) => m.dir === "inbound");
    const outbound = M.filter((m) => m.dir === "outbound");
    const inboxId = await folder(
      "inbox",
      "Posteingang",
      "INBOX",
      inbound.filter((m) => !m.read).length,
      inbound.length,
      10,
    );
    const sentId = await folder("sent", "Gesendet", "Sent", 0, outbound.length, 20);
    const draftsId = await folder("drafts", "Entwürfe", "Drafts", 0, 2, 30);
    await folder("archive", "Archiv", "Archive", 0, 4, 40);

    // Draft messages
    const drafts = [
      ["Entwurf: Angebot Logistikpark Süd", "Sehr geehrte Damen und Herren,\n\nanbei unser Entwurf..."],
      ["Entwurf: Nachfass Wohnbau Elbe", "Guten Tag,\n\nwir melden uns bezüglich Bauabschnitt 2..."],
    ];
    for (const [subj, body] of drafts) {
      await ensureRow(
        "mail",
        "email_messages",
        { tenant_id: tenantId, account_id: accountId, subject: subj },
        {
          folder_id: draftsId,
          direction: "outbound",
          from_address: MAILBOX,
          from_name: MAILBOX_DISPLAY,
          snippet: body.slice(0, 120),
          body_text: body,
          is_read: true,
          link_status: "unassigned",
        },
      );
    }

    for (const m of M) {
      const inboundMsg = m.dir === "inbound";
      const party = inboundMsg ? m.from : m.to;
      const fromAddr = inboundMsg
        ? party.email || (party.contact_email ?? senderEmail(party.name))
        : MAILBOX;
      const fromName = inboundMsg ? party.name : MAILBOX_DISPLAY;
      const snippet = m.body.replace(/\n+/g, " ").slice(0, 120);
      const ts = inboundMsg ? daysAgo(m.days) : daysAgo(m.days, 14);

      const msgId = await ensureRow(
        "mail",
        "email_messages",
        { tenant_id: tenantId, account_id: accountId, subject: m.subj },
        {
          folder_id: inboundMsg ? inboxId : sentId,
          direction: m.dir,
          from_address: fromAddr,
          from_name: fromName,
          snippet,
          body_text: m.body,
          received_at: inboundMsg ? ts : null,
          sent_at: inboundMsg ? null : ts,
          is_read: !!m.read,
          is_flagged: !!m.flag,
          link_status: m.link ? "linked" : "unassigned",
        },
      );

      const rcpt = inboundMsg
        ? { addr: MAILBOX, name: MAILBOX_DISPLAY }
        : {
            addr: party.email || party.contact_email || senderEmail(party.name),
            name: party.name,
          };
      await ensureRow(
        "mail",
        "email_recipients",
        { tenant_id: tenantId, message_id: msgId, kind: "to", address: rcpt.addr },
        { name: rcpt.name, position: 0 },
      );

      if (m.link?.id) {
        await ensureRow(
          "mail",
          "email_entity_links",
          { tenant_id: tenantId, message_id: msgId, entity_type: m.link.type, entity_id: m.link.id },
          { link_role: "primary", source: "manual", confidence: 1, created_by: userId },
        );
      } else if (m.link?.pick && ctx.leadIds?.[m.link.pick]) {
        await ensureRow(
          "mail",
          "email_entity_links",
          { tenant_id: tenantId, message_id: msgId, entity_type: "lead", entity_id: ctx.leadIds[m.link.pick] },
          { link_role: "primary", source: "manual", confidence: 1, created_by: userId },
        );
      }
    }

    bump("mail.messages");
    return accountId;
  }

  async function seedMailContacts(tenantId, accountId, customersByAlias) {
    const specs = [
      ["SW", "Sabine Krämer", "Leiterin Kreditorenbuchhaltung"],
      ["UKE", "Dr. Henrik Scholz", "Leiter Finanzbuchhaltung"],
      ["HIM", "Tobias Greve", "Projektleiter Wohnbau"],
      ["HBB", "Henning Bolte", "Leiter Infrastruktur"],
      ["UNI", "Dr. Felix Braun", "Laborbau Koordination"],
      ["LZN", "Martina Voigt", "Einkauf & Projektabrechnung"],
    ];
    for (const [alias, displayName, jobTitle] of specs) {
      const c = customersByAlias?.[alias];
      if (!c) continue;
      const email = c.contact_email || c.email;
      await ensureRow(
        "mail",
        "contacts",
        { tenant_id: tenantId, account_id: accountId, display_name: displayName },
        {
          first_name: displayName.split(" ").slice(-1)[0] === displayName ? displayName : displayName.split(" ").slice(0, -1).join(" "),
          last_name: displayName.includes(" ") ? displayName.split(" ").slice(-1)[0] : null,
          emails: JSON.stringify([{ address: email, kind: "work" }]),
          company: c.name,
          job_title: jobTitle,
          crm_match_entity_type: "customer",
          crm_match_entity_id: c.id,
          crm_match_confidence: 0.95,
          crm_match_confirmed: true,
        },
      );
    }
    bump("mail.contacts");
  }

  /** Generate calendar events from 1 year ago through 5 years ahead. */
  async function seedMailCalendar(tenantId, accountId, userId, ctx) {
    const { rows: existing } = await client.query(
      `select id from mail.calendar_events where tenant_id = $1 and account_id = $2`,
      [tenantId, accountId],
    );
    if (existing.length) {
      for (const { id } of existing) {
        await client.query(`delete from mail.calendar_event_links where event_id = $1`, [id]);
        await client.query(`delete from mail.calendar_attendees where event_id = $1`, [id]);
      }
      await client.query(`delete from mail.calendar_events where tenant_id = $1 and account_id = $2`, [
        tenantId,
        accountId,
      ]);
    }

    const attendees = [
      { addr: "t.schneider@nordbau.example", name: "Thomas Schneider" },
      { addr: "j.wagner@nordbau.example", name: "Julia Wagner" },
      { addr: "s.hoffmann@nordbau.example", name: "Sandra Hoffmann" },
      { addr: "m.brandt@nordbau.example", name: "Michael Brandt" },
    ];

    const events = [];
    const startYear = NOW.getFullYear() - 1;
    const endYear = NOW.getFullYear() + 5;

    // Monthly Vertrieb / Pipeline review (1st Tue each month)
    for (let y = startYear; y <= endYear; y++) {
      for (let mo = 0; mo < 12; mo++) {
        const d = new Date(y, mo, 1, 10, 0, 0);
        while (d.getDay() !== 2) d.setDate(d.getDate() + 1);
        if (d < addDays(-400) || d > addDays(365 * 5 + 30)) continue;
        events.push({
          subject: `Vertriebspipeline Review ${String(mo + 1).padStart(2, "0")}/${y}`,
          start: new Date(d),
          end: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 11, 30),
          location: "Besprechungsraum GF, Hamburg",
          attendees: [attendees[0], attendees[3]],
        });
      }
    }

    // Quarterly GF / Bauleitung
    for (let y = startYear; y <= endYear; y++) {
      for (const mo of [0, 3, 6, 9]) {
        const d = new Date(y, mo, 15, 9, 0, 0);
        if (d < addDays(-400) || d > addDays(365 * 5 + 30)) continue;
        events.push({
          subject: `Quartalsplanung Bau ${y} Q${Math.floor(mo / 3) + 1}`,
          start: d,
          end: new Date(y, mo, 15, 12, 0),
          location: "Zentrale Hamburg",
          attendees: [attendees[2], attendees[3]],
        });
      }
    }

    // BAU Messe Hamburg (every 2 years, November)
    for (let y = startYear; y <= endYear; y++) {
      if (y % 2 !== 0) continue;
      const d = new Date(y, 10, 5, 8, 0, 0);
      if (d < addDays(-400) || d > addDays(365 * 5 + 30)) continue;
      events.push({
        subject: `BAU Messe Hamburg ${y} – Messestand Nordbau`,
        start: d,
        end: new Date(y, 10, 7, 18, 0),
        location: "Hamburg Messe",
        attendees: [attendees[3], attendees[0]],
        allDay: true,
      });
    }

    // Project milestones from PROJECT specs
    const projectEvents = [
      { code: "BV-2025-003", name: "Abnahme Bauteil C", offset: 95, months: [] },
      { code: "BV-2025-003", name: "Baubesprechung wöchentlich", offset: null, recurring: "weekly", count: 20 },
      { code: "BV-2025-014", name: "Rohbau-Abnahme BA 1", offset: 180, months: [] },
      { code: "BV-2025-011", name: "Kanalbau – Trassenfreigabe", offset: 45, months: [] },
      { code: "BV-2025-021", name: "Fernwärme – Einbindung Netz", offset: 60, months: [] },
      { code: "BV-2025-016", name: "Parkhaus – Betonage Decke 2", offset: 30, months: [] },
      { code: "BV-2026-002", name: "Baustart Universitätsbibliothek", offset: 35, months: [] },
      { code: "BV-2026-002", name: "Grundsteinlegung Uni-Bibliothek", offset: 120, months: [] },
      { code: "BV-2026-004", name: "Baustart Umbau Ladenzeile", offset: 48, months: [] },
    ];

    for (const pe of projectEvents) {
      const projectId = ctx.projects?.[pe.code];
      if (pe.recurring === "weekly") {
        const d = addDays(-14);
        for (let i = 0; i < (pe.count || 12); i++) {
          const slot = addDays(i * 7 - 14);
          if (slot > addDays(365 * 5)) break;
          events.push({
            subject: `${pe.name} (${pe.code})`,
            start: new Date(slot.getFullYear(), slot.getMonth(), slot.getDate(), 8, 0),
            end: new Date(slot.getFullYear(), slot.getMonth(), slot.getDate(), 8, 45),
            location: "Baustelle",
            projectId,
            attendees: [attendees[0]],
          });
        }
      } else if (pe.offset != null) {
        const d = addDays(pe.offset);
        if (d <= addDays(365 * 5 + 60)) {
          events.push({
            subject: `${pe.name} (${pe.code})`,
            start: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10, 0),
            end: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0),
            location: "Baustelle / vor Ort",
            projectId,
            attendees: [attendees[0], attendees[1]],
          });
        }
      }
    }

    // CRM follow-up meetings (spread over next 2 years)
    const crmMeetings = [
      ["Stadt Ahrensburg – Erstgespräch Kita", 14],
      ["Gemeinde Reinbek – Feuerwehrgerätehaus", 21],
      ["Parkhausbetrieb Nord – Angebotspräsentation", 28],
      ["Wohnbau Elbe – Verhandlung BA 2", 45],
      ["Techno GmbH – Nachfass Bürogebäude", 60],
      ["Logistikpark Süd – Begehung Lagerhalle", 90],
      ["Klinik Nord – Erweiterung Zentrallager", 120],
      ["Stadt Ahrensburg – Vergabe Kita", 365],
      ["Universität Lübeck – Planungsworkshop 2028", 730],
      ["Nordbau – Strategie Vertrieb 2030", 1825],
    ];
    for (const [title, days] of crmMeetings) {
      const d = addDays(days);
      events.push({
        subject: title,
        start: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 14, 0),
        end: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 15, 30),
        location: days > 365 ? "Zentrale Hamburg" : "Kundentermin / Teams",
        attendees: [attendees[3], attendees[0]],
      });
    }

    let count = 0;
    for (const ev of events) {
      const eventId = await ensureRow(
        "mail",
        "calendar_events",
        { tenant_id: tenantId, account_id: accountId, subject: ev.subject, starts_at: isoTs(ev.start) },
        {
          ends_at: isoTs(ev.end),
          location: ev.location,
          organizer_address: MAILBOX,
          status: "confirmed",
          my_response: "organizer",
          all_day: !!ev.allDay,
        },
      );
      for (const [i, att] of (ev.attendees || []).entries()) {
        await ensureRow(
          "mail",
          "calendar_attendees",
          { tenant_id: tenantId, event_id: eventId, address: att.addr },
          { name: att.name, role: i === 0 ? "organizer" : "required", response: "accepted" },
        );
      }
      if (ev.projectId) {
        await ensureRow(
          "mail",
          "calendar_event_links",
          { tenant_id: tenantId, event_id: eventId, entity_type: "project", entity_id: ev.projectId },
          { created_by: userId },
        );
      }
      count++;
    }
    bump("mail.calendar_events");
    return count;
  }

  async function seedCrm(tenantId, userId, ctx) {
    await client.query(`select crm.seed_pipeline_stages_for_tenant($1::uuid)`, [tenantId]);

    await client.query(`delete from crm.opportunity_competitors where tenant_id = $1`, [tenantId]);
    await client.query(`delete from crm.lead_score_events where tenant_id = $1`, [tenantId]);
    await client.query(`delete from crm.lead_activities where tenant_id = $1`, [tenantId]);
    await client.query(`delete from crm.opportunities where tenant_id = $1`, [tenantId]);
    await client.query(`delete from crm.leads where tenant_id = $1`, [tenantId]);

    const { rows: stages } = await client.query(
      `select id, stage_key from crm.pipeline_stages where tenant_id = $1`,
      [tenantId],
    );
    const stage = (key) => stages.find((s) => s.stage_key === key)?.id ?? stages[0]?.id;

    const leads = [
      ["Stadt Ahrensburg", "Herr Müller", "qualification", "Öffentliche Hand", "website", "high", -45, 72, "hot"],
      ["Parkhausbetrieb Nord GmbH", "Frau Stein", "offer", "Immobilien", "website", "high", -30, 65, "hot"],
      ["Logistikpark Süd KG", "Herr Brandes", "first_meeting", "Logistik", "referral", "normal", -22, 38, "interesting"],
      ["Gemeinde Reinbek", "Frau Köhler", "calculation", "Öffentliche Hand", "email", "normal", -18, 45, "interesting"],
      ["Techno GmbH", "Herr Albrecht", "lead", "Maschinenbau", "website", "low", -8, 15, "cold"],
      ["Wohnbau Elbe eG", "Frau Dietrich", "negotiation", "Wohnungsbau", "existing_customer", "high", -60, 88, "high_close"],
      ["Klinik Nord", "Dr. Peters", "technical_alignment", "Gesundheit", "referral", "normal", -14, 42, "interesting"],
      ["Hafen Logistik AG", "Herr Voigt", "won", "Hafen", "existing_customer", "high", -90, 100, "high_close"],
      ["Stadtwerke Lübeck", "Frau Hansen", "follow_up", "Öffentliche Hand", "website", "normal", -5, 28, "interesting"],
      ["Immobilien Kruse GmbH", "Herr Kruse", "offer", "Immobilien", "fair", "normal", -35, 55, "interesting"],
      ["Schulträger Stormarn", "Frau Lindner", "qualification", "Öffentliche Hand", "website", "high", -3, 20, "cold"],
      ["Einkaufszentrum West", "Herr Pohl", "first_meeting", "Einzelhandel", "linkedin", "normal", -12, 32, "interesting"],
      ["Baugenossenschaft Nord", "Frau Schäfer", "lost", "Wohnungsbau", "referral", "low", -120, 0, "cold"],
      ["Med Campus HH", "Dr. Werner", "calculation", "Gesundheit", "website", "high", -25, 58, "interesting"],
      ["Autohaus Meyer", "Herr Meyer", "lead", "Einzelhandel", "phone", "low", -2, 8, "cold"],
      ["Energiepark Schleswig", "Frau Jansen", "qualification", "Energie", "website", "normal", -40, 35, "interesting"],
      ["Wohnquartier Elmshorn", "Herr Otte", "negotiation", "Wohnungsbau", "existing_customer", "high", -55, 82, "high_close"],
      ["Reha-Klinik Bad Segeberg", "Frau Roth", "offer", "Gesundheit", "email", "normal", -20, 48, "interesting"],
      ["Handelskette Nord", "Herr Beck", "follow_up", "Einzelhandel", "website", "normal", -7, 25, "cold"],
      ["Kommunalbau Kiel", "Frau Nielsen", "technical_alignment", "Öffentliche Hand", "referral", "high", -28, 52, "interesting"],
    ];

    const leadIds = {};
    const leadUuidByCompany = {};
    for (const [company, contact, stg, industry, source, prio, inqDays, score, band] of leads) {
      const status = stg === "won" ? "won" : stg === "lost" ? "lost" : "open";
      const id = await ensureRow(
        "crm",
        "leads",
        { tenant_id: tenantId, company },
        {
          contact_name: contact,
          email: senderEmail(company),
          phone: "+49 40 84219-" + String(Math.abs(company.length * 7) % 900 + 100),
          industry,
          location: company.includes("Lübeck") ? "Lübeck" : "Hamburg / Norddeutschland",
          source,
          priority: prio,
          stage_id: stage(stg),
          score,
          score_band: band,
          status,
          inquiry_date: dateFromNow(inqDays),
          notes: `Anfrage: ${company} – via ${source === "website" ? "Webseite " + DEMO_WEBSITE : source}.`,
          created_by: userId,
          owner_user_id: userId,
        },
      );
      leadIds[company.split(" ")[0]] = id;
      leadUuidByCompany[company] = id;

      const activities = [
        ["email", "Erstanfrage eingegangen", "Anfrage über Webseite / E-Mail.", inqDays, true],
        ["call", "Telefonisches Erstgespräch", "Bedarf und Zeitplan besprochen.", inqDays + 3, stg !== "lead"],
        ["meeting", "Vor-Ort-Termin / Teams", "Begehung oder Präsentation.", inqDays + 10, !["lead", "qualification"].includes(stg)],
        ["note", "Interne Einschätzung", "Kalkulation durch Bauleitung angefordert.", inqDays + 5, true],
      ];
      for (const [atype, title, body, dueDays, done] of activities) {
        await ensureRow(
          "crm",
          "lead_activities",
          { tenant_id: tenantId, lead_id: id, activity_type: atype, title },
          {
            body,
            due_at: daysFromNow(dueDays > 0 ? dueDays : -dueDays),
            done_at: done ? daysAgo(Math.abs(dueDays)) : null,
            created_by: userId,
          },
        );
      }

      if (score > 40) {
        await ensureRow(
          "crm",
          "lead_score_events",
          { tenant_id: tenantId, lead_id: id, action_key: "website_inquiry" },
          { points: 25, note: "Anfrage über Firmenwebseite", created_by: userId },
        );
      }
    }

    const opps = [
      ["Kita-Neubau Ahrensburg", "Stadt Ahrensburg", "qualification", 1250000, 30, 45, null, null],
      ["Parkdeck-Sanierung Nord", "Parkhausbetrieb Nord GmbH", "offer", 340000, 60, 20, "AN-2026-0025", null],
      ["Wohnquartier BA 2 – Rohbau", "Wohnbau Elbe eG", "negotiation", 2900000, 75, 30, null, null],
      ["Feuerwehrgerätehaus Reinbek", "Gemeinde Reinbek", "calculation", 780000, 40, 60, null, null],
      ["Kaikante Instandsetzung", "Hafen Logistik AG", "won", 1560000, 100, -5, null, "BV-2025-011"],
      ["Universitätsbibliothek Lübeck", "Universität", "offer", 890000, 55, 90, "AN-2026-0012", "BV-2026-002"],
      ["Med Campus Erweiterung", "Med Campus HH", "calculation", 2100000, 35, 120, null, null],
      ["Einkaufszentrum West – Umbau", "Einkaufszentrum West", "first_meeting", 560000, 20, 75, null, null],
      ["Energiepark Schleswig Phase 2", "Energiepark Schleswig", "qualification", 4200000, 15, 180, null, null],
      ["Reha-Klinik Bad Segeberg", "Reha-Klinik Bad Segeberg", "offer", 980000, 50, 45, null, null],
      ["Wohnquartier Elmshorn BA 3", "Wohnquartier Elmshorn", "negotiation", 1850000, 70, 35, null, null],
      ["Kommunalbau Kiel Schulneubau", "Kommunalbau Kiel", "technical_alignment", 3200000, 45, 90, null, null],
    ];

    for (const [name, companyMatch, stg, valueEur, prob, closeDays, offerNum, projectCode] of opps) {
      const lead =
        Object.entries(leadUuidByCompany).find(([c]) => name.includes(c.split(" ")[0]) || c.includes(companyMatch))?.[1] ??
        leadUuidByCompany[companyMatch];
      const oppId = await ensureRow(
        "crm",
        "opportunities",
        { tenant_id: tenantId, name },
        {
          lead_id: lead ?? null,
          stage_id: stage(stg),
          value_minor: Math.round(valueEur * 100),
          probability: prob,
          expected_close: dateFromNow(closeDays),
          status: stg === "won" ? "won" : "open",
          owner_user_id: userId,
          created_by: userId,
          offer_id: offerNum ? ctx.offers?.[offerNum] ?? null : null,
          project_id: projectCode ? ctx.projects?.[projectCode] ?? null : null,
        },
      );

      if (["offer", "negotiation", "calculation"].includes(stg)) {
        const competitors = [
          ["Bauunternehmen Hansen GmbH", "Regionaler Mitbewerber, günstiger"],
          ["Norddeutsche Hochbau AG", "Starke Referenzen im Gesundheitsbau"],
        ];
        for (const [cname, notes] of competitors.slice(0, stg === "negotiation" ? 2 : 1)) {
          await ensureRow(
            "crm",
            "opportunity_competitors",
            { tenant_id: tenantId, opportunity_id: oppId, name: cname },
            { notes },
          );
        }
      }
    }

    bump("crm.leads");
    bump("crm.opportunities");
    return { leadIds, leadUuidByCompany };
  }

  async function seedNotifications(tenantId, userId) {
    await client.query(
      `delete from public.hr_core_notifications where tenant_id = $1 and source_type = 'seed_demo'`,
      [tenantId],
    );
    const rows = [
      ["crm", "Neue Bauanfrage über Webseite", "Stadt Ahrensburg: Kita-Neubau – Lead qualifizieren.", "/dashboard/crm/leads", false],
      ["crm", "Opportunity in Verhandlung", "Wohnquartier BA 2 – Rohbau (2,9 Mio. €) wartet auf Freigabe.", "/dashboard/crm/opportunities", false],
      ["finance", "Rechnung überfällig", "Offene Forderung bei Hanseatische Immobilien AG prüfen.", "/dashboard/finance", false],
      ["projects", "Projekt pausiert", "Dachsanierung Bürohaus Kiel – Status ON_HOLD.", "/dashboard/projects", false],
      ["projects", "Budget-Warnung", "Fernwärmeleitung Hamburg-Mitte: Stundenbudget zu 96 % ausgeschöpft.", "/dashboard/projects", false],
      ["hr", "Neue Bewerbung", "Bewerbung als Polier (Hochbau) eingegangen.", "/dashboard/hr", false],
      ["inventory", "Bestand niedrig", "Betonstahl 12 mm unter Mindestbestand.", "/dashboard/inventory", true],
      ["finance", "Zahlungseingang", "Zahlungseingang von Stadtwerke Hamburg AG verbucht.", "/dashboard/finance", true],
      ["projects", "Meilenstein fällig", "Abnahme Bauteil C in 14 Tagen.", "/dashboard/projects", true],
      ["mail", "Neue E-Mail", "Nachtrag-Freigabe Hafenbetrieb Bremerhaven.", "/dashboard/mail", false],
      ["crm", "Lead heiß", "Parkhausbetrieb Nord – Angebotsphase, Nachfass in 3 Tagen.", "/dashboard/crm/pipeline", false],
      ["mail", "Termin heute", "Vertriebspipeline Review – 10:00 Uhr.", "/dashboard/mail/calendar", false],
    ];
    for (const [cat, title, body, link, read] of rows) {
      await ensureRow(
        "public",
        "hr_core_notifications",
        { tenant_id: tenantId, user_id: userId, source_type: "seed_demo", title },
        { category: cat, body, link, is_read: read, is_archived: false },
      );
    }
    bump("notifications");
  }

  async function seedTasks(tenantId, userId, ctx) {
    const titles = [
      "Nachtrag Fernwärmeleitung freigeben",
      "Angebot Parkdeck-Sanierung nachfassen",
      "Baustellenbegehung Logistikhalle",
      "Bewerbungsgespräch Polier terminieren",
      "Abnahmeprotokoll Bauteil C prüfen",
      "CRM: Lead Stadt Ahrensburg qualifizieren",
      "Webseiten-Anfrage Techno GmbH bearbeiten",
      "Angebot Uni-Bibliothek finalisieren",
      "Wochenbericht an GF senden",
      "Materialbestellung Betonstahl bestätigen",
    ];
    await client.query(
      `delete from public.tenant_tasks where tenant_id = $1 and title = any($2::text[])`,
      [tenantId, titles],
    );

    const proj = (code) => ctx.projects?.[code];
    const rows = [
      [titles[0], "open", "high", 1, "project", proj("BV-2025-011"), "BV-2025-011"],
      [titles[1], "open", "high", 3, null, null, null],
      [titles[2], "open", "normal", 2, "project", proj("BV-2024-007"), "BV-2024-007"],
      [titles[3], "open", "low", 5, null, null, null],
      [titles[4], "open", "normal", 1, "project", proj("BV-2025-003"), "BV-2025-003"],
      [titles[5], "open", "high", 0, null, null, null],
      [titles[6], "open", "normal", 2, null, null, null],
      [titles[7], "open", "high", 4, "project", proj("BV-2026-002"), "BV-2026-002"],
      [titles[8], "done", "low", -1, null, null, null],
      [titles[9], "open", "normal", 0, null, null, null],
    ];
    for (const [title, status, prio, dueDays, letype, leid, lelabel] of rows) {
      await ensureRow(
        "public",
        "tenant_tasks",
        { tenant_id: tenantId, title, created_by: userId },
        {
          status,
          priority: prio,
          due_date: dateFromNow(dueDays),
          assignee_user_id: userId,
          linked_entity_type: letype,
          linked_entity_id: leid,
          linked_entity_label: lelabel,
          completed_at: status === "done" ? isoTs(NOW) : null,
        },
      );
    }
    bump("tenant_tasks");
  }

  async function seedReminders(tenantId, userId, ctx) {
    await client.query(
      `delete from public.hr_core_reminders where tenant_id = $1 and reminder_type like 'seed_%'`,
      [tenantId],
    );
    const fallbackId = ctx.projects?.["BV-2025-003"] ?? userId;
    const rows = [
      ["seed_crm_followup", "LEAD", ctx.leadIds?.Parkhausbetrieb ?? fallbackId, 3, userId],
      ["seed_project_milestone", "PROJECT", ctx.projects?.["BV-2025-003"] ?? fallbackId, 14, userId],
      ["seed_finance_dunning", "INVOICE", ctx.latestInvoice?.id ?? fallbackId, 7, userId],
      ["seed_crm_offer", "LEAD", ctx.leadIds?.Gemeinde ?? fallbackId, 21, userId],
    ];
    for (const [rtype, etype, eid, days, targetUser] of rows) {
      if (!eid) continue;
      await ensureRow(
        "public",
        "hr_core_reminders",
        { tenant_id: tenantId, reminder_type: rtype, entity_type: etype, entity_id: eid },
        {
          due_date: dateFromNow(days),
          target_user_id: targetUser,
          remind_days_before: 2,
          is_active: true,
        },
      );
    }
    bump("reminders");
  }

  async function seedRichCommunications(tenantId, userId, ctx) {
    for (const legacy of LEGACY_MAILBOXES) {
      await cleanupMailbox(tenantId, legacy);
    }
    await seedCompanyBranding(tenantId);
    const crmResult = await seedCrm(tenantId, userId, ctx);
    const accountId = await seedMailbox(tenantId, userId, { ...ctx, leadIds: crmResult.leadIds });
    const calCount = await seedMailCalendar(tenantId, accountId, userId, ctx);
    await seedMailContacts(tenantId, accountId, ctx.customersByAlias);
    await seedNotifications(tenantId, userId);
    await seedTasks(tenantId, userId, ctx);
    await seedReminders(tenantId, userId, { ...ctx, leadIds: crmResult.leadIds });
    return {
      mail_account: MAILBOX,
      calendar_events: calCount,
      leads: Object.keys(crmResult.leadUuidByCompany).length,
    };
  }

  return { seedRichCommunications };
}
