import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect } from "next/navigation";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { hasHrPlus } from "@/lib/hr-plus";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { lagerAssetsHubHref } from "@/lib/nav/module-hub-tabs";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
type RoleJoinRow = { roles: { name: string }[] | null };
type InventoryItem = {
 id: string;
 article_code: string;
 article_name: string;
 article_type: string;
 size: string;
 color: string | null;
 stock_quantity: number;
 min_stock_level: number;
 unit_price: number | null;
 is_active: boolean;
};
type ClothingIssue = {
 id: string;
 employee_id: string;
 inventory_item_id: string;
 quantity: number;
 issued_at: string;
 returned_at: string | null;
 returned_quantity: number;
 condition_at_return: string | null;
 notes: string | null;
 hr_core_employees?: { first_name: string; last_name: string };
 hr_plus_clothing_inventory?: { article_name: string; size: string; color: string | null };
};
type ClothingSize = {
 employee_id: string;
 first_name: string;
 last_name: string;
 shirt_size: string | null;
 pants_size: string | null;
 shoe_size: string | null;
 jacket_size: string | null;
};
const TYPE_KEY_MAP: Record<string, string> = {
 CLOTHING: "clothing",
 PPE: "ppe",
 FOOTWEAR: "shoes",
};
async function createInventoryItem(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const { error } = await supabase.from("hr_plus_clothing_inventory").insert({
 tenant_id: tenantData,
 article_code: formData.get("article_code") as string,
 article_name: formData.get("article_name") as string,
 article_type: formData.get("article_type") as string,
 size: formData.get("size") as string,
 color: (formData.get("color") as string) || null,
 stock_quantity: parseInt(formData.get("stock_quantity") as string) || 0,
 min_stock_level: parseInt(formData.get("min_stock_level") as string) || 0,
 unit_price: (formData.get("unit_price") as string) ? parseFloat(formData.get("unit_price") as string) : null,
 });
 if (error) redirect(`/dashboard/hr/hr-plus-clothing-inventory?error=${encodeURIComponent(error.message)}`);
 revalidatePath("/dashboard/hr/hr-plus-clothing-inventory");
 redirect("/dashboard/hr/hr-plus-clothing-inventory?ok=item_created");
}
async function updateStock(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const itemId = formData.get("item_id") as string;
 const newQty = parseInt(formData.get("stock_quantity") as string);
 const { error } = await supabase.from("hr_plus_clothing_inventory")
 .update({ stock_quantity: newQty, updated_at: new Date().toISOString() })
 .eq("id", itemId);
 if (error) redirect(`/dashboard/hr/hr-plus-clothing-inventory?error=${encodeURIComponent(error.message)}`);
 revalidatePath("/dashboard/hr/hr-plus-clothing-inventory");
 redirect("/dashboard/hr/hr-plus-clothing-inventory?ok=stock_updated");
}
async function issueClothing(formData: FormData) {
 "use server";
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const { data: { user } } = await supabase.auth.getUser();
 const inventoryItemId = formData.get("inventory_item_id") as string;
 const employeeId = formData.get("employee_id") as string;
 const quantity = parseInt(formData.get("quantity") as string) || 1;
 // Create issue record
 const { error: issueErr } = await supabase.from("hr_plus_clothing_issues").insert({
 tenant_id: tenantData,
 employee_id: employeeId,
 inventory_item_id: inventoryItemId,
 quantity,
 issued_by: user?.id,
 });
 if (issueErr) redirect(`/dashboard/hr/hr-plus-clothing-inventory?error=${encodeURIComponent(issueErr.message)}`);
 // Decrease stock
 const { data: item } = await supabase.from("hr_plus_clothing_inventory").select("stock_quantity").eq("id", inventoryItemId).single();
 if (item) {
 await supabase.from("hr_plus_clothing_inventory")
 .update({ stock_quantity: Math.max(0, item.stock_quantity - quantity) })
 .eq("id", inventoryItemId);
 }
 revalidatePath("/dashboard/hr/hr-plus-clothing-inventory");
 redirect("/dashboard/hr/hr-plus-clothing-inventory?ok=issued");
}
export default async function ClothingInventoryPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const { t } = await getServerTranslator();
 const supabase = await createClient();
 const { data: { user }, error: userErr } = await supabase.auth.getUser();
 if (userErr || !user) redirect("/auth");
 // Role + HR+ check
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canAccess = roleNames.includes("admin") || roleNames.includes("hr");
 if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");
 await requireAddonAccess("hr_plus");
 const hrPlusEnabled = await hasHrPlus();
 const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, profile?.tenant_id));
 const urlOk = typeof params.ok === "string" ? params.ok : "";
 const urlError = typeof params.error === "string" ? params.error : "";
 // Fetch data
 const [inventoryRes, issuesRes, demandRes, employeesRes] = await Promise.all([
 supabase.from("hr_plus_clothing_inventory").select("*").eq("is_active", true).order("article_code").order("size"),
 supabase.from("hr_plus_clothing_issues")
 .select("*, hr_core_employees(first_name, last_name), hr_plus_clothing_inventory(article_name, size, color)")
 .is("returned_at", null)
 .order("issued_at", { ascending: false })
 .limit(100),
 supabase.from("hr_plus_v_clothing_demand").select("*"),
 supabase.from("hr_core_employees").select("id, first_name, last_name").eq("is_active", true).order("last_name"),
 ]);
 const inventory = (inventoryRes.data ?? []) as InventoryItem[];
 const issues = (issuesRes.data ?? []) as unknown as ClothingIssue[];
 const demand = (demandRes.data ?? []) as ClothingSize[];
 const employees = employeesRes.data ?? [];
 // Low stock items
 const lowStock = inventory.filter(i => i.stock_quantity <= i.min_stock_level);
 // Build demand aggregation
 const sizeFields = ["shirt_size", "pants_size", "shoe_size", "jacket_size"] as const;
 return (
 <div className="space-y-6">
 <div className="flex items-center justify-between">
 <div className="flex items-center gap-2">
 <ShellPageTitle title={t("dashboard.personnel.hrPlus.clothingInventory.title")} />
 <span className="rounded bg-[var(--theme-badge-soft-bg)] px-2 py-0.5 text-company-primary text-xs font-medium">{t("dashboard.personnel.hrPlus.label")}</span>
 </div>
  </div>
 {urlOk && (
 <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
 ✓ {urlOk === "item_created" ? t("dashboard.personnel.hrPlus.clothingInventory.successItemCreated") : urlOk === "stock_updated" ? t("dashboard.personnel.hrPlus.clothingInventory.successStockUpdated") : urlOk === "issued" ? t("dashboard.personnel.hrPlus.clothingInventory.successIssued") : t("common.success")}
 </div>
 )}
 {urlError && (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
 ✗ {decodeURIComponent(urlError)}
 </div>
 )}
 {/* Low Stock Warning */}
 {lowStock.length > 0 && (
 <div className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
 <strong>{t("dashboard.personnel.hrPlus.clothingInventory.reorderRequired")}</strong> {lowStock.length} {t("dashboard.personnel.hrPlus.clothingInventory.stats.belowMinimum")} —{" "}
 {lowStock.slice(0, 3).map(i => `${i.article_name} ${i.size} (${i.stock_quantity}/${i.min_stock_level})`).join(", ")}
 {lowStock.length > 3 && t("dashboard.personnel.hrPlus.clothingInventory.andMore", { count: lowStock.length - 3 })}
 </div>
 )}
 {/* Stats */}
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.stats.itemTypes")}</div>
 <div className="text-3xl font-semibold text-company-primary mt-1">{new Set(inventory.map(i => i.article_code)).size}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.stats.totalStock")}</div>
 <div className="text-3xl font-semibold text-[var(--status-ok-fg)] mt-1">{inventory.reduce((sum, i) => sum + i.stock_quantity, 0)}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.stats.currentlyIssued")}</div>
 <div className="text-3xl font-semibold text-[var(--status-warn-fg)] mt-1">{issues.reduce((sum, i) => sum + i.quantity, 0)}</div>
 </div>
 <div className="ui-section p-5">
 <div className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.stats.belowMinimum")}</div>
 <div className="text-3xl font-semibold text-[var(--status-bad-fg)] mt-1">{lowStock.length}</div>
 </div>
 </div>
 {/* Demand Overview (from employee clothing sizes) */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.clothingInventory.demandOverviewTitle")}</h2>
 <p className="text-sm text-[var(--shell-text-secondary)] mb-4">
 {t("dashboard.personnel.hrPlus.clothingInventory.demandDesc")}
 </p>
 {demand.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.noSizesHintPrefix")} <Link href={lagerAssetsHubHref("clothing")} className="ui-link">{t("dashboard.personnel.hrPlus.clothingInventory.sizesLinkLabel")}</Link> {t("dashboard.personnel.hrPlus.clothingInventory.noSizesHintSuffix")}</p>
 ) : (
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
 {sizeFields.map(field => {
 const sizeMap: Record<string, number> = {};
 demand.forEach(d => {
 const size = d[field as keyof ClothingSize] as string | null;
 if (size) sizeMap[size] = (sizeMap[size] || 0) + 1;
 });
 const entries = Object.entries(sizeMap).sort(([a], [b]) => a.localeCompare(b));
 if (entries.length === 0) return null;
 return (
 <div key={field} className="border rounded p-3">
 <div className="text-sm font-medium mb-2">{t(`dashboard.personnel.hrPlus.clothingInventory.demandSizeLabels.${field}`)}</div>
 <div className="space-y-1">
 {entries.map(([size, count]) => {
 // Find stock for this size (approximate match)
 const inStock = inventory
 .filter(i => i.size === size)
 .reduce((sum, i) => sum + i.stock_quantity, 0);
 const needsMore = count > inStock;
 return (
 <div key={size} className="flex items-center justify-between text-sm">
 <span className="font-mono">{size}</span>
 <div className="flex items-center gap-2">
 <span className="font-medium">{count} {t("dashboard.personnel.hrPlus.clothingInventory.employeesShort")}</span>
 <span className={`text-xs ${needsMore ? "text-[var(--status-bad-fg)]" : "text-[var(--status-ok-fg)]"}`}>
 ({t("dashboard.personnel.hrPlus.clothingInventory.stockLabel")}: {inStock})
 </span>
 </div>
 </div>
 );
 })}
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 {/* Inventory Table */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.title")}</h2>
 {inventory.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.empty")}</p>
 ) : (
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.itemCode")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.label")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.type")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.size")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.color")}</th>
 <th className="px-3 py-2 font-medium text-right">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.stock")}</th>
 <th className="px-3 py-2 font-medium text-right">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.minimum")}</th>
 <th className="px-3 py-2 font-medium text-right">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.price")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.headers.adjustStock")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {inventory.map(item => (
 <tr key={item.id} className={`hover:bg-[var(--shell-nav-hover-bg)] ${item.stock_quantity <= item.min_stock_level ? "bg-[var(--status-bad-bg)]" : ""}`}>
 <td className="px-3 py-2 font-mono text-xs">{item.article_code}</td>
 <td className="px-3 py-2 font-medium">{item.article_name}</td>
 <td className="px-3 py-2"><span className="rounded bg-[var(--color-neutral-100)] px-1.5 py-0.5 text-xs">{t(`dashboard.personnel.hrPlus.clothingInventory.createItem.typeOptions.${TYPE_KEY_MAP[item.article_type] ?? "clothing"}`)}</span></td>
 <td className="px-3 py-2 font-medium">{item.size}</td>
 <td className="px-3 py-2 text-[var(--shell-text-secondary)]">{item.color || "—"}</td>
 <td className={`px-3 py-2 text-right font-medium ${item.stock_quantity <= item.min_stock_level ? "text-[var(--status-bad-fg)]" : "text-[var(--status-ok-fg)]"}`}>
 {item.stock_quantity}
 </td>
 <td className="px-3 py-2 text-right text-[var(--shell-text-secondary)]">{item.min_stock_level}</td>
 <td className="px-3 py-2 text-right">{item.unit_price ? fmt.currency(Math.round(item.unit_price * 100)) : "—"}</td>
 <td className="px-3 py-2">
 <form action={updateStock} className="flex gap-1">
 <input type="hidden" name="item_id" value={item.id} />
 <Input type="number" name="stock_quantity" defaultValue={item.stock_quantity} className="w-16 px-1.5 text-xs text-center"  />
 <Button type="submit" variant="outline" size="xs">{t("dashboard.personnel.hrPlus.clothingInventory.inventoryTable.adjustButton")}</Button>
 </form>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 </div>
 {/* Issue Clothing */}
 <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
 {/* New Item */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.title")}</h2>
 <form action={createInventoryItem} className="space-y-3">
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.itemCodeRequired")}</div>
 <Input name="article_code" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.clothingInventory.createItem.placeholders.itemCode")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.labelRequired")}</div>
 <Input name="article_name" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.clothingInventory.createItem.placeholders.label")}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.type")}</div>
 <NativeSelect name="article_type" className="w-full">
 <option value="CLOTHING">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.typeOptions.clothing")}</option>
 <option value="PPE">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.typeOptions.ppe")}</option>
 <option value="FOOTWEAR">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.typeOptions.shoes")}</option>
 </NativeSelect>
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.sizeRequired")}</div>
 <Input name="size" required className="w-full" placeholder={t("dashboard.personnel.hrPlus.clothingInventory.createItem.placeholders.size")}  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.color")}</div>
 <Input name="color" className="w-full" placeholder={t("dashboard.personnel.hrPlus.clothingInventory.createItem.placeholders.color")}  />
 </label>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.initialStock")}</div>
 <Input name="stock_quantity" type="number" defaultValue="0" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.minimumStock")}</div>
 <Input name="min_stock_level" type="number" defaultValue="0" className="w-full"  />
 </label>
 <label className="text-sm">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.createItem.fields.unitPrice")}</div>
 <Input name="unit_price" type="number" step="0.01" className="w-full"  />
 </label>
 </div>
 <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
 {t("common.create")}
 </Button>
 </form>
 </div>
 {/* Issue Form */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("dashboard.personnel.hrPlus.clothingInventory.issue.title")}</h2>
 {inventory.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.issue.noItemsHint")}</p>
 ) : (
 <form action={issueClothing} className="space-y-3">
 <label className="text-sm block">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.issue.fields.employeeRequired")}</div>
 <NativeSelect name="employee_id" required className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.clothingInventory.issue.fields.pleaseChoose")}</option>
 {employees.map(e => <option key={e.id} value={e.id}>{e.last_name}, {e.first_name}</option>)}
 </NativeSelect>
 </label>
 <label className="text-sm block">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.issue.fields.itemRequired")}</div>
 <NativeSelect name="inventory_item_id" required className="w-full">
 <option value="">{t("dashboard.personnel.hrPlus.clothingInventory.issue.fields.pleaseChoose")}</option>
 {inventory.filter(i => i.stock_quantity > 0).map(i => (
 <option key={i.id} value={i.id}>
 {i.article_name} — {t("dashboard.personnel.hrPlus.clothingInventory.sizePrefix")} {i.size}{i.color ? ` (${i.color})` : ""} [{i.stock_quantity} {t("dashboard.personnel.hrPlus.clothingInventory.available")}]
 </option>
 ))}
 </NativeSelect>
 </label>
 <label className="text-sm block">
 <div className="mb-1">{t("dashboard.personnel.hrPlus.clothingInventory.issue.fields.quantity")}</div>
 <Input name="quantity" type="number" defaultValue="1" min="1" className="w-full max-w-[120px]"  />
 </label>
 <Button className={buttonClasses({ variant: "success", size: "sm" })} type="submit">
 {t("dashboard.personnel.hrPlus.clothingInventory.recordIssue")}
 </Button>
 </form>
 )}
 </div>
 </div>
 {/* Active Issues */}
 <div className="ui-section p-5">
 <h2 className="font-medium mb-4">{t("assets.assignments")}</h2>
 {issues.length === 0 ? (
 <p className="text-sm text-[var(--shell-text-muted)]">{t("dashboard.personnel.hrPlus.clothingInventory.issue.openIssuesEmpty")}</p>
 ) : (
 <div className="overflow-x-auto">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-3 py-2 font-medium">{t("hr.employee")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.issue.openIssuesTable.headers.item")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.issue.openIssuesTable.headers.size")}</th>
 <th className="px-3 py-2 font-medium text-right">{t("dashboard.personnel.hrPlus.clothingInventory.issue.openIssuesTable.headers.quantity")}</th>
 <th className="px-3 py-2 font-medium">{t("dashboard.personnel.hrPlus.clothingInventory.issue.openIssuesTable.headers.issuedAt")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {issues.map(issue => (
 <tr key={issue.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-3 py-2 font-medium">
 {issue.hr_core_employees ? `${issue.hr_core_employees.last_name}, ${issue.hr_core_employees.first_name}` : "—"}
 </td>
 <td className="px-3 py-2">
 {issue.hr_plus_clothing_inventory?.article_name ?? "—"}
 {issue.hr_plus_clothing_inventory?.color && <span className="ml-1 text-[var(--shell-text-muted)]">({issue.hr_plus_clothing_inventory.color})</span>}
 </td>
 <td className="px-3 py-2">{issue.hr_plus_clothing_inventory?.size ?? "—"}</td>
 <td className="px-3 py-2 text-right">{issue.quantity}</td>
 <td className="px-3 py-2 text-[var(--shell-text-secondary)]">{issue.issued_at}</td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 </div>
 </div>
 );
}
