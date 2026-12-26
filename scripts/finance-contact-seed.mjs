/**
 * Contact-book seeding helpers (customer/vendor/free contacts, primary contact repair).
 */

import {
  CUSTOMER_EXTRA_CONTACTS,
  CUSTOMER_WEBSITES,
  EXTRA_VENDORS,
  FREE_CONTACTS,
  VENDOR_EXTRA_CONTACTS,
} from "./finance-contact-seed-data.mjs";

export { CUSTOMER_EXTRA_CONTACTS, CUSTOMER_WEBSITES, EXTRA_VENDORS, FREE_CONTACTS, VENDOR_EXTRA_CONTACTS };

export function createContactBookSeeder(deps) {
  const { client, bump, ensureRowFresh, qualified } = deps;

  async function nextContactNumber(tenantId) {
    const { rows } = await client.query(
      `select coalesce(
        max((regexp_replace(contact_number, '^K-', ''))::int) filter (where contact_number ~ '^K-[0-9]+$'),
        0
      ) + 1 as n
       from (
         select contact_number from finance.customer_contacts where tenant_id = $1
         union all
         select contact_number from finance.vendor_contacts where tenant_id = $1
         union all
         select contact_number from finance.free_contacts where tenant_id = $1
       ) all_contacts`,
      [tenantId],
    );
    return `K-${String(rows[0].n).padStart(5, "0")}`;
  }

  async function ensureContactNumber(schema, table, contactId, tenantId) {
    const { rows } = await client.query(
      `select contact_number from ${qualified(schema, table)} where id = $1`,
      [contactId],
    );
    if (rows[0]?.contact_number) return rows[0].contact_number;
    const num = await nextContactNumber(tenantId);
    await client.query(`update ${qualified(schema, table)} set contact_number = $2 where id = $1`, [
      contactId,
      num,
    ]);
    return num;
  }

  async function upsertPrimaryCustomerContact(tenantId, customerId, cs) {
    const website = cs.website ?? CUSTOMER_WEBSITES[cs.alias] ?? null;

    await client.query(
      `update finance.customer_contacts set is_primary = false where tenant_id = $1 and customer_id = $2`,
      [tenantId, customerId],
    );

    const byName = await client.query(
      `select id from finance.customer_contacts
       where tenant_id = $1 and customer_id = $2 and name = $3 limit 1`,
      [tenantId, customerId, cs.contact_name],
    );

    let contactId = byName.rows[0]?.id;
    if (contactId) {
      await client.query(
        `update finance.customer_contacts set
          email = $2, phone = $3, website = $4, role = $5, is_primary = true
         where id = $1`,
        [contactId, cs.contact_email, cs.contact_phone, website, cs.contact_role],
      );
    } else {
      const wrongPrimary = await client.query(
        `select cc.id from finance.customer_contacts cc
         join finance.customers c on c.id = cc.customer_id
         where cc.tenant_id = $1 and cc.customer_id = $2
           and (cc.name = c.name or cc.name = c.legal_name or cc.role = 'Zentrale')
         order by cc.is_primary desc, cc.created_at
         limit 1`,
        [tenantId, customerId],
      );
      if (wrongPrimary.rows[0]) {
        contactId = wrongPrimary.rows[0].id;
        await client.query(
          `update finance.customer_contacts set
            name = $2, email = $3, phone = $4, website = $5, role = $6, is_primary = true
           where id = $1`,
          [contactId, cs.contact_name, cs.contact_email, cs.contact_phone, website, cs.contact_role],
        );
      } else {
        const num = await nextContactNumber(tenantId);
        const ins = await client.query(
          `insert into finance.customer_contacts (
            tenant_id, customer_id, contact_number, name, email, phone, website, role, is_primary
          ) values ($1,$2,$3,$4,$5,$6,$7,$8,true) returning id`,
          [
            tenantId,
            customerId,
            num,
            cs.contact_name,
            cs.contact_email,
            cs.contact_phone,
            website,
            cs.contact_role,
          ],
        );
        contactId = ins.rows[0].id;
        bump("finance.customer_contacts");
      }
    }

    await ensureContactNumber("finance", "customer_contacts", contactId, tenantId);
    await client.query(
      `update finance.customer_contacts set is_primary = false
       where tenant_id = $1 and customer_id = $2 and id <> $3 and is_primary`,
      [tenantId, customerId, contactId],
    );
    await client.query(
      `update finance.customer_contacts set is_primary = true where id = $1`,
      [contactId],
    );
  }

  async function upsertSecondaryCustomerContact(tenantId, customerId, contact) {
    const existing = await client.query(
      `select id from finance.customer_contacts
       where tenant_id = $1 and customer_id = $2 and name = $3 limit 1`,
      [tenantId, customerId, contact.name],
    );
    if (existing.rows[0]) {
      await client.query(
        `update finance.customer_contacts set
          email = $2, phone = $3, website = $4, role = $5, is_primary = false
         where id = $1`,
        [
          existing.rows[0].id,
          contact.email,
          contact.phone,
          contact.website ?? null,
          contact.role,
        ],
      );
      await ensureContactNumber("finance", "customer_contacts", existing.rows[0].id, tenantId);
      return;
    }
    const num = await nextContactNumber(tenantId);
    await client.query(
      `insert into finance.customer_contacts (
        tenant_id, customer_id, contact_number, name, email, phone, website, role, is_primary
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,false)`,
      [
        tenantId,
        customerId,
        num,
        contact.name,
        contact.email,
        contact.phone,
        contact.website ?? null,
        contact.role,
      ],
    );
    bump("finance.customer_contacts");
  }

  async function upsertPrimaryVendorContact(tenantId, vendorId, v) {
    await client.query(
      `update finance.vendor_contacts set is_primary = false where tenant_id = $1 and vendor_id = $2`,
      [tenantId, vendorId],
    );

    const byName = await client.query(
      `select id from finance.vendor_contacts
       where tenant_id = $1 and vendor_id = $2 and name = $3 limit 1`,
      [tenantId, vendorId, v.contact_name],
    );

    let contactId = byName.rows[0]?.id;
    if (contactId) {
      await client.query(
        `update finance.vendor_contacts set
          email = $2, phone = $3, website = $4, role = $5, is_primary = true
         where id = $1`,
        [contactId, v.contact_email, v.contact_phone, v.contact_website ?? null, v.contact_role],
      );
    } else {
      const wrongPrimary = await client.query(
        `select vc.id from finance.vendor_contacts vc
         join finance.vendors vnd on vnd.id = vc.vendor_id
         where vc.tenant_id = $1 and vc.vendor_id = $2
           and (vc.name = vnd.name or vc.name = vnd.legal_name)
         order by vc.is_primary desc, vc.created_at
         limit 1`,
        [tenantId, vendorId],
      );
      if (wrongPrimary.rows[0]) {
        contactId = wrongPrimary.rows[0].id;
        await client.query(
          `update finance.vendor_contacts set
            name = $2, email = $3, phone = $4, website = $5, role = $6, is_primary = true
           where id = $1`,
          [
            contactId,
            v.contact_name,
            v.contact_email,
            v.contact_phone,
            v.contact_website ?? null,
            v.contact_role,
          ],
        );
      } else {
        const num = await nextContactNumber(tenantId);
        const ins = await client.query(
          `insert into finance.vendor_contacts (
            tenant_id, vendor_id, contact_number, name, email, phone, website, role, is_primary
          ) values ($1,$2,$3,$4,$5,$6,$7,$8,true) returning id`,
          [
            tenantId,
            vendorId,
            num,
            v.contact_name,
            v.contact_email,
            v.contact_phone,
            v.contact_website ?? null,
            v.contact_role,
          ],
        );
        contactId = ins.rows[0].id;
        bump("finance.vendor_contacts");
      }
    }

    await ensureContactNumber("finance", "vendor_contacts", contactId, tenantId);
    await client.query(
      `update finance.vendor_contacts set is_primary = false
       where tenant_id = $1 and vendor_id = $2 and id <> $3 and is_primary`,
      [tenantId, vendorId, contactId],
    );
    await client.query(`update finance.vendor_contacts set is_primary = true where id = $1`, [contactId]);
  }

  async function upsertSecondaryVendorContact(tenantId, vendorId, contact) {
    const existing = await client.query(
      `select id from finance.vendor_contacts
       where tenant_id = $1 and vendor_id = $2 and name = $3 limit 1`,
      [tenantId, vendorId, contact.name],
    );
    if (existing.rows[0]) {
      await client.query(
        `update finance.vendor_contacts set
          email = $2, phone = $3, role = $4, is_primary = false
         where id = $1`,
        [existing.rows[0].id, contact.email, contact.phone, contact.role],
      );
      await ensureContactNumber("finance", "vendor_contacts", existing.rows[0].id, tenantId);
      return;
    }
    const num = await nextContactNumber(tenantId);
    await client.query(
      `insert into finance.vendor_contacts (
        tenant_id, vendor_id, contact_number, name, email, phone, role, is_primary
      ) values ($1,$2,$3,$4,$5,$6,$7,false)`,
      [tenantId, vendorId, num, contact.name, contact.email, contact.phone, contact.role],
    );
    bump("finance.vendor_contacts");
  }

  async function dedupeFinanceCustomers(tenantId) {
    const { rows: groups } = await client.query(
      `select name, array_agg(id order by
          (case when vat_id is not null and vat_id <> '' then 0 else 1 end),
          (case when email is not null and email <> '' then 0 else 1 end),
          created_at,
          id
        ) as ids
       from finance.customers
       where tenant_id = $1
       group by name
       having count(*) > 1`,
      [tenantId],
    );

    for (const group of groups) {
      const [canonicalId, ...duplicateIds] = group.ids;
      for (const duplicateId of duplicateIds) {
        await client.query(
          `update finance.customer_contacts set customer_id = $2
           where tenant_id = $1 and customer_id = $3`,
          [tenantId, canonicalId, duplicateId],
        );
        await client.query(
          `update finance.invoices set customer_id = $2
           where tenant_id = $1 and customer_id = $3`,
          [tenantId, canonicalId, duplicateId],
        );
        await client.query(
          `update finance.dunning_notices set customer_id = $2
           where tenant_id = $1 and customer_id = $3`,
          [tenantId, canonicalId, duplicateId],
        );
        await client.query(`delete from finance.customers where id = $1 and tenant_id = $2`, [
          duplicateId,
          tenantId,
        ]);
        bump("finance.customers.deduped");
      }
    }
  }

  async function seedCustomerContacts(tenantId, customersCatalog) {
    await dedupeFinanceCustomers(tenantId);

    const { rows: customerRows } = await client.query(
      `select id, name from finance.customers where tenant_id = $1`,
      [tenantId],
    );

    for (const cs of customersCatalog) {
      const row = customerRows.find((r) => r.name === cs.name);
      if (!row) continue;

      const website = cs.website ?? CUSTOMER_WEBSITES[cs.alias] ?? null;

      await client.query(
        `update finance.customers set
          customer_number = $3,
          legal_name = $4,
          vat_id = $5,
          tax_number = $6,
          payment_terms = $7,
          email = $8,
          phone = $9,
          website = $10,
          invoice_email = coalesce(invoice_email, $8),
          status = 'active'
         where id = $1 and tenant_id = $2`,
        [
          row.id,
          tenantId,
          cs.customer_number,
          cs.legal_name,
          cs.vat_id,
          cs.tax_number,
          cs.payment_terms,
          cs.email,
          cs.phone,
          website,
        ],
      );

      await upsertPrimaryCustomerContact(tenantId, row.id, cs);

      await client.query(
        `delete from finance.customer_contacts cc
         using finance.customers c
         where cc.customer_id = c.id
           and cc.tenant_id = $1
           and cc.customer_id = $2
           and cc.is_primary = false
           and (cc.name = c.name or cc.name = c.legal_name or cc.role = 'Zentrale')
           and cc.name <> $3`,
        [tenantId, row.id, cs.contact_name],
      );

      const extras = CUSTOMER_EXTRA_CONTACTS[cs.alias] ?? [];
      for (const extra of extras) {
        await upsertSecondaryCustomerContact(tenantId, row.id, extra);
      }
    }
  }

  async function seedVendorContacts(tenantId, vendorsCatalog) {
    const aliasByName = {};
    for (const v of vendorsCatalog) aliasByName[v.name] = v.alias;

    const { rows: vendorRows } = await client.query(
      `select id, name from finance.vendors where tenant_id = $1`,
      [tenantId],
    );

    for (const v of vendorsCatalog) {
      const row = vendorRows.find((r) => r.name === v.name);
      if (!row) continue;
      await upsertPrimaryVendorContact(tenantId, row.id, v);

      const extras = VENDOR_EXTRA_CONTACTS[v.alias] ?? [];
      for (const extra of extras) {
        await upsertSecondaryVendorContact(tenantId, row.id, extra);
      }
    }
  }

  async function seedFreeContacts(tenantId) {
    for (const fc of FREE_CONTACTS) {
      const id = await ensureRowFresh(
        "finance",
        "free_contacts",
        { tenant_id: tenantId, name: fc.name },
        {
          email: fc.email,
          phone: fc.phone,
          role: fc.role,
          organization: fc.organization,
          website: fc.website ?? null,
          notes: fc.notes ?? null,
        },
      );
      await ensureContactNumber("finance", "free_contacts", id, tenantId);
    }
  }

  async function seedContactBook(tenantId, customersCatalog, vendorsCatalog) {
    await seedCustomerContacts(tenantId, customersCatalog);
    await seedVendorContacts(tenantId, vendorsCatalog);
    await seedFreeContacts(tenantId);

    const { rows } = await client.query(
      `select
        (select count(*)::int from finance.customer_contacts where tenant_id = $1) as customer_contacts,
        (select count(*)::int from finance.vendor_contacts where tenant_id = $1) as vendor_contacts,
        (select count(*)::int from finance.free_contacts where tenant_id = $1) as free_contacts,
        (select count(*)::int from finance.customer_contacts cc
          join finance.customers c on c.id = cc.customer_id
          where cc.tenant_id = $1 and cc.is_primary
            and cc.name <> c.name and cc.name <> coalesce(c.legal_name, '')) as valid_primary_customers`,
      [tenantId],
    );
    return rows[0];
  }

  return {
    seedContactBook,
    upsertPrimaryCustomerContact,
    upsertPrimaryVendorContact,
  };
}
