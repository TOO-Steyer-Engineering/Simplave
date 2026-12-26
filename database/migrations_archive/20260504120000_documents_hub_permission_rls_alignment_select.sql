-- DHPRA: Documents Hub — Permission/RLS Alignment
-- Route-Guard (`requireDocumentsPlatformRead`) erlaubt `documents.platform.read` ODER `documents.platform.manage`.
-- Vorige SELECT-Policies prüften teils nur `documents.platform.read` → potenziell leere Hub-Liste bei Manage-only-Zuweisung.
-- Minimaler Abgleich: gleiche ODER-Logik für alle Plattform-SELECT-Policies, die ausschließlich `read` prüften.

-- ── core.documents ──────────────────────────────────────────────────────────
DROP POLICY IF EXISTS core_documents_tenant_select ON core.documents;
CREATE POLICY core_documents_tenant_select ON core.documents
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('documents.platform.read')
      OR public.has_permission('documents.platform.manage')
    )
  );

-- ── storage.objects (platform-documents bucket) ───────────────────────────
DROP POLICY IF EXISTS platform_documents_storage_select ON storage.objects;
CREATE POLICY platform_documents_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'platform-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND (
      public.has_permission('documents.platform.read')
      OR public.has_permission('documents.platform.manage')
    )
  );

-- ── core.document_secondary_links ─────────────────────────────────────────
DROP POLICY IF EXISTS document_secondary_links_select ON core.document_secondary_links;
CREATE POLICY document_secondary_links_select ON core.document_secondary_links
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('documents.platform.read')
      OR public.has_permission('documents.platform.manage')
    )
  );

-- ── core.document_validated_facts ───────────────────────────────────────────
DROP POLICY IF EXISTS document_validated_facts_select ON core.document_validated_facts;
CREATE POLICY document_validated_facts_select ON core.document_validated_facts
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('documents.platform.read')
      OR public.has_permission('documents.platform.manage')
    )
  );
