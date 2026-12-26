/**
 * Idempotent inventory / warehouse seed (categories, articles, stock, transfers,
 * reservations, stock counts).
 */

import { createHash } from "node:crypto";
import {
  INVENTORY_ARTICLES,
  INVENTORY_CATEGORIES,
  INVENTORY_RESERVATIONS,
  INVENTORY_STOCK_COUNTS,
  INVENTORY_STOCK_PLACEMENTS,
  INVENTORY_TRANSFERS,
  INVENTORY_WAREHOUSES,
} from "./inventory-seed-data.mjs";

function inventorySeedRefUuid(key) {
  const hex = createHash("sha256").update(`easy-erp-inventory-seed:${key}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function eurToMinor(eur) {
  return Math.round(Number(eur) * 100);
}

/** @param {import("pg").Client} client */
export async function loadProjectCodeMap(client, tenantId) {
  const { rows } = await client.query(
    `select id, code from public.projects where tenant_id = $1`,
    [tenantId],
  );
  return Object.fromEntries(rows.map((r) => [r.code, r.id]));
}

export function createInventorySeeder(deps) {
  const { client, bump, ensureRowFresh, isoDate, isoTs, addDays, counters } = deps;

  async function applySeedInventoryMovement(
    tenantId,
    userId,
    articleId,
    warehouseId,
    delta,
    movementType,
    refKey,
    notes,
  ) {
    if (delta === 0) return false;
    const refId = inventorySeedRefUuid(refKey);
    const existing = await client.query(
      `select id from inventory.stock_movements
         where tenant_id = $1 and reference_type = 'seed' and reference_id = $2::uuid
           and article_id = $3 and warehouse_id = $4`,
      [tenantId, refId, articleId, warehouseId],
    );
    if (existing.rows[0]) return false;

    await client.query(
      `insert into inventory.stock_movements (
         tenant_id, article_id, warehouse_id, quantity_delta, movement_type,
         reference_type, reference_id, notes, created_by
       ) values ($1, $2, $3, $4, $5, 'seed', $6::uuid, $7, $8)`,
      [tenantId, articleId, warehouseId, delta, movementType, refId, notes ?? null, userId],
    );
    await client.query(
      `insert into inventory.stock_levels (tenant_id, article_id, warehouse_id, quantity_on_hand, quantity_reserved)
       values ($1, $2, $3, $4, 0)
       on conflict (article_id, warehouse_id) do update set
         quantity_on_hand = inventory.stock_levels.quantity_on_hand + excluded.quantity_on_hand,
         updated_at = now()`,
      [tenantId, articleId, warehouseId, delta],
    );
    bump("inventory.stock_movements");
    return true;
  }

  async function seedInventory(tenantId, userId, projects) {
    const categories = {};
    for (const c of INVENTORY_CATEGORIES) {
      categories[c.code] = await ensureRowFresh(
        "inventory",
        "article_categories",
        { tenant_id: tenantId, code: c.code },
        { name: c.name, is_active: true },
      );
    }

    const warehouses = {};
    for (const w of INVENTORY_WAREHOUSES) {
      warehouses[w.code] = await ensureRowFresh(
        "inventory",
        "warehouses",
        { tenant_id: tenantId, code: w.code },
        {
          name: w.name,
          location: w.location,
          is_active: true,
          is_default: w.is_default === true,
        },
      );
    }

    const articles = {};
    for (const a of INVENTORY_ARTICLES) {
      articles[a.no] = await ensureRowFresh(
        "inventory",
        "articles",
        { tenant_id: tenantId, article_number: a.no },
        {
          category_id: categories[a.cat] ?? null,
          name: a.name,
          description: a.desc ?? null,
          unit: a.unit,
          barcode: a.barcode ?? null,
          status: a.status ?? "active",
          purchase_price_minor: eurToMinor(a.purchase),
          sales_price_minor: eurToMinor(a.sales ?? 0),
          min_stock_level: a.min ?? 0,
        },
      );
    }

    let movementCount = 0;
    for (const s of INVENTORY_STOCK_PLACEMENTS) {
      const articleId = articles[s.art];
      const warehouseId = warehouses[s.wh];
      if (!articleId || !warehouseId) continue;
      const added = await applySeedInventoryMovement(
        tenantId,
        userId,
        articleId,
        warehouseId,
        s.qty,
        "in",
        `stock:${s.wh}:${s.art}`,
        `Seed-Anfangsbestand ${s.art} → ${s.wh}`,
      );
      if (added) movementCount += 1;

      if (s.reserved != null && s.reserved > 0) {
        await client.query(
          `update inventory.stock_levels
              set quantity_reserved = $4, updated_at = now()
            where tenant_id = $1 and article_id = $2 and warehouse_id = $3`,
          [tenantId, articleId, warehouseId, s.reserved],
        );
      }
    }

    for (const t of INVENTORY_TRANSFERS) {
      const articleId = articles[t.art];
      const fromId = warehouses[t.from];
      const toId = warehouses[t.to];
      if (!articleId || !fromId || !toId) continue;
      const refBase = `xfer:${t.from}:${t.to}:${t.art}`;
      const outAdded = await applySeedInventoryMovement(
        tenantId,
        userId,
        articleId,
        fromId,
        -t.qty,
        "transfer_out",
        `${refBase}:out`,
        t.note ?? null,
      );
      const inAdded = await applySeedInventoryMovement(
        tenantId,
        userId,
        articleId,
        toId,
        t.qty,
        "transfer_in",
        `${refBase}:in`,
        t.note ?? null,
      );
      if (outAdded) movementCount += 1;
      if (inAdded) movementCount += 1;
    }

    for (const r of INVENTORY_RESERVATIONS) {
      const articleId = articles[r.art];
      const warehouseId = warehouses[r.wh];
      if (!articleId || !warehouseId) continue;
      const refId = inventorySeedRefUuid(`res:${r.wh}:${r.art}:${r.project ?? "general"}`);
      const projectId = r.project ? projects[r.project] : null;
      await ensureRowFresh(
        "inventory",
        "stock_reservations",
        { tenant_id: tenantId, reference_type: "seed", reference_id: refId },
        {
          article_id: articleId,
          warehouse_id: warehouseId,
          quantity: r.qty,
          status: "active",
          notes: r.note ?? (projectId ? `Projekt ${r.project}` : null),
          created_by: userId,
        },
      );
    }

    for (const sc of INVENTORY_STOCK_COUNTS) {
      const warehouseId = warehouses[sc.wh];
      if (!warehouseId) continue;
      const countDate = isoDate(addDays(sc.dateOffset));
      const countId = await ensureRowFresh(
        "inventory",
        "stock_counts",
        { tenant_id: tenantId, warehouse_id: warehouseId, notes: sc.note },
        {
          status: sc.status,
          count_date: countDate,
          created_by: userId,
          completed_at: sc.status === "completed" ? isoTs(addDays(sc.dateOffset)) : null,
          completed_by: sc.status === "completed" ? userId : null,
        },
      );

      for (const line of sc.lines) {
        const articleId = articles[line.art];
        if (!articleId) continue;
        await ensureRowFresh(
          "inventory",
          "stock_count_lines",
          { stock_count_id: countId, article_id: articleId },
          {
            tenant_id: tenantId,
            expected_quantity: line.expected,
            counted_quantity: line.counted,
            notes: line.counted == null ? "Noch nicht gezählt" : null,
          },
        );

        if (sc.status === "completed" && line.counted != null && line.counted !== line.expected) {
          const variance = line.counted - line.expected;
          const adjusted = await applySeedInventoryMovement(
            tenantId,
            userId,
            articleId,
            warehouseId,
            variance,
            "count_adjustment",
            `count:${sc.wh}:${line.art}`,
            `Inventur ${sc.note}`,
          );
          if (adjusted) movementCount += 1;
        }
      }
    }

    const stats = {
      categories: Object.keys(categories).length,
      warehouses: Object.keys(warehouses).length,
      articles: Object.keys(articles).length,
      movements_seeded: movementCount,
      reservations: INVENTORY_RESERVATIONS.length,
      stock_counts: INVENTORY_STOCK_COUNTS.length,
    };

    if (counters) {
      counters["inventory.categories"] = stats.categories;
      counters["inventory.warehouses"] = stats.warehouses;
      counters["inventory.articles"] = stats.articles;
      counters["inventory.movements_seeded"] = stats.movements_seeded;
      counters["inventory.reservations"] = stats.reservations;
      counters["inventory.stock_counts"] = stats.stock_counts;
    }

    return stats;
  }

  return { seedInventory };
}
