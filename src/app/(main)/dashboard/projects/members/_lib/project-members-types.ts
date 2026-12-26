export type ProjectMemberBrowseRow = {
  id: string;
  projectId: string;
  projectCode: string | null;
  projectName: string;
  projectIsActive: boolean;
  employeeId: string;
  employeeFirstName: string;
  employeeLastName: string;
  employeeNumber: string | null;
  employeeIsActive: boolean;
  memberRole: string;
  vendorId: string | null;
  vendorName: string | null;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectMemberProjectOption = {
  id: string;
  code: string | null;
  name: string;
  isActive: boolean;
};

export type ProjectMemberEmployeeOption = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNumber: string | null;
  isActive: boolean;
};

export type ProjectMemberVendorOption = {
  id: string;
  name: string;
};
