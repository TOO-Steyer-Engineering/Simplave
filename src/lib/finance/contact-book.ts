export type ContactPartyType = "customer" | "vendor" | "free";

export type ContactDetailData = {
  id: string;
  partyType: ContactPartyType;
  partyId: string | null;
  partyName: string | null;
  contactNumber: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  organization: string | null;
  notes: string | null;
  isPrimary: boolean;
};

export type ContactFormInitial = ContactDetailData;

export const CONTACT_PARTY_TYPES: ContactPartyType[] = ["customer", "vendor", "free"];

export function isContactPartyType(value: string): value is ContactPartyType {
  return (CONTACT_PARTY_TYPES as readonly string[]).includes(value);
}

export function contactBookRowToDetail(row: {
  id: string;
  contactNumber: string | null;
  partyType: ContactPartyType;
  partyId: string | null;
  partyName: string | null;
  organization: string | null;
  notes: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  isPrimary: boolean;
}): ContactDetailData {
  return {
    id: row.id,
    partyType: row.partyType,
    partyId: row.partyId,
    partyName: row.partyName,
    contactNumber: row.contactNumber,
    name: row.name,
    email: row.email,
    phone: row.phone,
    website: row.website,
    role: row.role,
    organization: row.organization,
    notes: row.notes,
    isPrimary: row.isPrimary,
  };
}

export function partnerContactToDetail(params: {
  id: string;
  partyType: "customer" | "vendor";
  partyId: string;
  partyName: string | null;
  contactNumber: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  isPrimary?: boolean;
}): ContactDetailData {
  return {
    id: params.id,
    partyType: params.partyType,
    partyId: params.partyId,
    partyName: params.partyName,
    contactNumber: params.contactNumber,
    name: params.name,
    email: params.email,
    phone: params.phone,
    website: params.website,
    role: params.role,
    organization: null,
    notes: null,
    isPrimary: params.isPrimary ?? true,
  };
}

export type PartyPrimaryContactDialogSource = {
  partyType: "customer" | "vendor";
  partyId: string;
  partyName: string | null;
  contact?: {
    id?: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    role?: string | null;
  } | null;
};

export function resolvePartyPrimaryContactDialog(
  source: PartyPrimaryContactDialogSource,
): { mode: "edit"; contact: ContactFormInitial } | { mode: "persist" } {
  const contact = source.contact;
  if (!contact?.id) return { mode: "persist" };
  return {
    mode: "edit",
    contact: partnerContactToDetail({
      id: contact.id,
      partyType: source.partyType,
      partyId: source.partyId,
      partyName: source.partyName,
      contactNumber: null,
      name: contact.name,
      email: contact.email ?? null,
      phone: contact.phone ?? null,
      website: contact.website ?? null,
      role: contact.role ?? null,
      isPrimary: true,
    }),
  };
}
