/**
 * PostgREST embed hints for hr_core_employees → departments.
 * After org-chart migration (departments.head_employee_id → hr_core_employees)
 * the bare `departments(name)` embed is ambiguous (PGRST201).
 */
export const employeeDepartmentNameEmbed =
  "departments!employees_department_id_fkey(name)" as const;

export const employeeLocationNameEmbed = "locations(name)" as const;

export const employeeDepartmentLocationNameEmbeds =
  `${employeeDepartmentNameEmbed}, ${employeeLocationNameEmbed}` as const;

/** Nested embed from child tables pointing at hr_core_employees. */
export const nestedEmployeeDepartmentNameEmbed =
  `hr_core_employees(first_name, last_name, ${employeeDepartmentNameEmbed})` as const;
