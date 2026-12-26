import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
type RoleJoinRow = { roles: { name: string }[] | null };
export async function POST(
 request: Request,
 { params }: { params: Promise<{ employeeId: string }> }
) {
 const { employeeId } = await params;
 const locale = await getEffectiveLocale();
 const { t } = await getServerTranslatorForLocale(locale);
 const supabase = await createClient();
 // Check authentication
 const { data: { user }, error: userErr } = await supabase.auth.getUser();
 if (userErr || !user) {
 return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
 }
 // Check roles
 const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
 const roleNames = roleRes.error
 ? []
 : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
 const canEdit = roleNames.includes("admin") || roleNames.includes("hr");
 if (!canEdit) {
 return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
 }
 // Get the update data from the request body
 const updateData = await request.json();
 // Build the update object with only the fields that were provided
 const fieldsToUpdate: Record<string, unknown> = {};
 // Pension fields
 if ("pension_participation" in updateData) {
 fieldsToUpdate.pension_participation = updateData.pension_participation;
 }
 if ("pension_employee_contribution" in updateData) {
 fieldsToUpdate.pension_employee_contribution = updateData.pension_employee_contribution;
 }
 // VWL fields
 if ("vwl_participation" in updateData) {
 fieldsToUpdate.vwl_participation = updateData.vwl_participation;
 }
 if ("vwl_employer_amount" in updateData) {
 fieldsToUpdate.vwl_employer_amount = updateData.vwl_employer_amount;
 }
 if ("vwl_employee_amount" in updateData) {
 fieldsToUpdate.vwl_employee_amount = updateData.vwl_employee_amount;
 }
 if ("vwl_contract_number" in updateData) {
 fieldsToUpdate.vwl_contract_number = updateData.vwl_contract_number;
 }
 if ("vwl_bank_name" in updateData) {
 fieldsToUpdate.vwl_bank_name = updateData.vwl_bank_name;
 }
 // Company car fields
 if ("company_car" in updateData) {
 fieldsToUpdate.company_car = updateData.company_car;
 }
 if ("company_car_type" in updateData) {
 fieldsToUpdate.company_car_type = updateData.company_car_type;
 }
 if ("company_car_license_plate" in updateData) {
 fieldsToUpdate.company_car_license_plate = updateData.company_car_license_plate;
 }
 if ("company_car_taxation_method" in updateData) {
 fieldsToUpdate.company_car_taxation_method = updateData.company_car_taxation_method;
 }
 if ("company_car_list_price" in updateData) {
 fieldsToUpdate.company_car_list_price = updateData.company_car_list_price;
 }
 if ("company_car_distance_km" in updateData) {
 fieldsToUpdate.company_car_distance_km = updateData.company_car_distance_km;
 }
 // Bank account fields
 if ("bank_iban" in updateData) {
 fieldsToUpdate.bank_iban = updateData.bank_iban;
 }
 if ("bank_bic" in updateData) {
 fieldsToUpdate.bank_bic = updateData.bank_bic;
 }
 if ("bank_name" in updateData) {
 fieldsToUpdate.bank_name = updateData.bank_name;
 }
 if ("bank_account_holder" in updateData) {
 fieldsToUpdate.bank_account_holder = updateData.bank_account_holder;
 }
 // Social security fields
 if ("social_security_number" in updateData) {
 fieldsToUpdate.social_security_number = updateData.social_security_number;
 }
 if ("tax_id" in updateData) {
 fieldsToUpdate.tax_id = updateData.tax_id;
 }
 if ("tax_class" in updateData) {
 fieldsToUpdate.tax_class = updateData.tax_class;
 }
 if ("church_tax" in updateData) {
 fieldsToUpdate.church_tax = updateData.church_tax;
 }
 if ("health_insurance_type" in updateData) {
 fieldsToUpdate.health_insurance_type = updateData.health_insurance_type;
 }
 if ("health_insurance_name" in updateData) {
 fieldsToUpdate.health_insurance_name = updateData.health_insurance_name;
 }
 if ("health_insurance_number" in updateData) {
 fieldsToUpdate.health_insurance_number = updateData.health_insurance_number;
 }
 if ("children_count" in updateData) {
 fieldsToUpdate.children_count = updateData.children_count;
 }
 if (Object.keys(fieldsToUpdate).length === 0) {
 return NextResponse.json({ error: t("api.errors.noFieldsToUpdate") }, { status: 400 });
 }
 // Update the employee
 const { error } = await supabase
 .from("hr_core_employees")
 .update(fieldsToUpdate)
 .eq("id", employeeId);
 if (error) {
 return NextResponse.json({ error: error.message }, { status: 500 });
 }
 return NextResponse.json({ success: true });
}
