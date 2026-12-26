/**
 * Support Search Registry – source of truth für strukturierte Suche.
 * Spec: p1_support_mvp_and_plus_ui_plan (P1-01)
 */

export {
  support_search_registry as SUPPORT_SEARCH_REGISTRY,
  searchSupportRegistry,
  type SupportSearchRegistryEntry as SupportSearchItem,
  type SupportSearchAnswer,
  type SupportSearchSource,
} from "@/lib/support-search-registry";
