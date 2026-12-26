/**
 * BlockSuite 0.19.5 hat keine i18n-API: Slash-Menue und Formatleiste
 * sind fest auf Englisch verdrahtet. Dieser Overlay uebersetzt die
 * sichtbaren Namen/Beschreibungen anhand der App-Sprache (de/en/fr/es/
 * it/nl/pl/ru), entfernt die Zeilenaktionen Nach oben/unten, Kopieren,
 * Duplizieren und Loeschen, legt "Neues Dokument" auf denselben
 * Datei-Upload wie Anhang, ersetzt den File-System-Access-Picker durch
 * ein Datei-Input, und schneidet den Import-Dialog auf HTML und
 * Markdown zu (kein Notion, kein Coming soon, kein AFFiNE-Werbetext).
 *
 * Die englischen Originale bleiben in `alias`, damit /heading und
 * /bold weiter finden. Ein Snapshot der DEFAULT_CONFIG.items bleibt
 * unangetastet -- sonst waere nach einem Sprachwechsel nichts mehr
 * zum Zurueckuebersetzen da.
 */

import { installNotesFilePicker } from "@/lib/notes/blocksuite-file-picker";

export type SlashTranslate = (
  key: string,
  vars?: Record<string, string | number>,
) => string;

type SlashGroup = { groupName: string; [key: string]: unknown };
type SlashLeaf = {
  name?: string;
  description?: string;
  alias?: string[];
  action?: (ctx: unknown) => unknown;
  subMenu?: SlashMenuEntry[];
  [key: string]: unknown;
};
type SlashGenerator = (ctx: unknown) => SlashMenuEntry[];
export type SlashMenuEntry = SlashGroup | SlashLeaf | SlashGenerator;

const SLASH_STRING_KEYS: Record<string, string> = {
  Basic: "groupBasic",
  Headings: "groupHeadings",
  List: "groupList",
  Style: "groupStyle",
  Page: "groupPage",
  "Content & Media": "groupContent",
  Date: "groupDate",
  Database: "groupDatabase",
  Actions: "groupActions",
  "Document Group & Frame": "groupDocument",
  Text: "text",
  "Heading 1": "heading1",
  "Heading 2": "heading2",
  "Heading 3": "heading3",
  "Heading 4": "heading4",
  "Heading 5": "heading5",
  "Heading 6": "heading6",
  "Other Headings": "otherHeadings",
  "Code Block": "codeBlock",
  Divider: "divider",
  Quote: "quote",
  "Inline equation": "inlineEquation",
  "Bulleted List": "bulletedList",
  "Numbered List": "numberedList",
  "To-do List": "todoList",
  Bold: "bold",
  Italic: "italic",
  Underline: "underline",
  Strikethrough: "strikethrough",
  "New Doc": "newDoc",
  "Linked Doc": "linkedDoc",
  Image: "image",
  Link: "link",
  Attachment: "attachment",
  YouTube: "youtube",
  GitHub: "github",
  Figma: "figma",
  Loom: "loom",
  Equation: "equation",
  Today: "today",
  Tomorrow: "tomorrow",
  Yesterday: "yesterday",
  Now: "now",
  "Table View": "tableView",
  Todo: "todo",
  "Kanban View": "kanbanView",
  "Move Up": "moveUp",
  "Move Down": "moveDown",
  Copy: "copy",
  Duplicate: "duplicate",
  Delete: "delete",
  "Start typing with plain text.": "descText",
  "Headings in the largest font.": "descH1",
  "Headings in the 2nd font size.": "descH2",
  "Headings in the 3rd font size.": "descH3",
  "Headings in the 4th font size.": "descH4",
  "Headings in the 5th font size.": "descH5",
  "Headings in the 6th font size.": "descH6",
  "Create a bulleted list.": "descBullet",
  "Create a numbered list.": "descNumbered",
  "Add tasks to a to-do list.": "descTodo",
  "Code snippet with formatting.": "descCode",
  "Add a blockquote for emphasis.": "descQuote",
  "Visually separate content.": "descDivider",
  "Create a equation block.": "descEquation",
  "Start a new document.": "descNewDoc",
  "Link to another document.": "descLinkedDoc",
  "Insert an image.": "descImage",
  "Add a bookmark for reference.": "descLink",
  "Attach a file to document.": "descAttachment",
  "Embed a YouTube video.": "descYoutube",
  "Link to a GitHub repository.": "descGithub",
  "Embed a Figma document.": "descFigma",
  "Display items in a table format.": "descTable",
  "Visualize data in a dashboard.": "descKanban",
  "Shift this line up.": "descMoveUp",
  "Shift this line down.": "descMoveDown",
  "Copy this line to clipboard.": "descCopy",
  "Create a duplicate of this line.": "descDuplicate",
  "Remove this line permanently.": "descDelete",
};

const SLASH_PREFIXES: { english: string; key: string }[] = [
  { english: "Frame: ", key: "framePrefix" },
  { english: "Group: ", key: "groupPrefix" },
];

const CHROME_STRING_KEYS: Record<string, string> = {
  "Type '/' for commands": "placeholder",
  Untitled: "untitled",
  "New Record": "newRecord",
  "Delete Database": "deleteDatabase",
  "Create Table": "createTable",
  "Create Linked Doc": "createLinkedDoc",
  "Copied to clipboard": "copied",
  Title: "titleColumn",
  Status: "statusColumn",
  TODO: "statusTodo",
  "In Progress": "statusInProgress",
  Done: "statusDone",
  Properties: "properties",
  Filter: "filter",
  Filters: "filters",
  Sort: "sort",
  Group: "group",
  "Add filter": "addFilter",
  "Add filter group": "addFilterGroup",
  "Add property": "addProperty",
  "Add Property": "addProperty",
  "Add sort": "addSort",
  "Filter group": "filterGroup",
  And: "and",
  Or: "or",
};

const CHROME_SAFE_FOR_DOM = new Set([
  "Type '/' for commands",
  "New Record",
  "Delete Database",
  "Create Table",
  "Create Linked Doc",
  "Copied to clipboard",
  "Table View",
  "Kanban View",
  "Properties",
  "Filter",
  "Filters",
  "Sort",
  "Group",
  "Add filter",
  "Add filter group",
  "Add property",
  "Add Property",
  "Add sort",
  "Filter group",
  "And",
  "Or",
]);

const DATE_ITEM_NAMES = new Set(["Today", "Tomorrow", "Yesterday", "Now"]);

const HIDDEN_SLASH_ITEM_NAMES = new Set([
  "Move Up",
  "Move Down",
  "Copy",
  "Duplicate",
  "Delete",
]);

const HIDDEN_SLASH_GROUP_NAMES = new Set(["Actions"]);

export function omitHiddenSlashMenuItems(
  items: SlashMenuEntry[],
): SlashMenuEntry[] {
  return items.flatMap((item): SlashMenuEntry[] => {
    if (typeof item === "function") {
      return [(ctx: unknown) => omitHiddenSlashMenuItems(item(ctx))];
    }
    if ("groupName" in item && typeof item.groupName === "string") {
      return HIDDEN_SLASH_GROUP_NAMES.has(item.groupName) ? [] : [item];
    }
    const leaf = item as SlashLeaf;
    if (typeof leaf.name === "string" && HIDDEN_SLASH_ITEM_NAMES.has(leaf.name)) {
      return [];
    }
    if (Array.isArray(leaf.subMenu)) {
      return [{ ...leaf, subMenu: omitHiddenSlashMenuItems(leaf.subMenu) }];
    }
    return [item];
  });
}

function isSlashGroup(item: SlashMenuEntry): item is SlashGroup {
  return typeof item !== "function" && "groupName" in item && typeof item.groupName === "string";
}

function findSlashAction(
  items: SlashMenuEntry[],
  name: string,
): SlashLeaf["action"] | undefined {
  for (const item of items) {
    if (typeof item === "function" || isSlashGroup(item)) continue;
    const leaf = item as SlashLeaf;
    if (leaf.name === name) return leaf.action;
    if (Array.isArray(leaf.subMenu)) {
      const found = findSlashAction(leaf.subMenu, name);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * "New Doc" erzeugt in BlockSuite eine zweite Seite in der Collection.
 * In EasyERP ist eine Collection genau eine Notiz -- der Eintrag bleibt
 * deshalb ohne sichtbare Wirkung. Stattdessen derselbe Dateidialog wie
 * beim Anhang-Befehl.
 */
export function rewireSlashNewDocToUpload(
  items: SlashMenuEntry[],
  uploadAction = findSlashAction(items, "Attachment"),
): SlashMenuEntry[] {
  if (!uploadAction) return items;

  return items.map((item) => {
    if (typeof item === "function") {
      return (ctx: unknown) => {
        const generated = item(ctx);
        return rewireSlashNewDocToUpload(
          generated,
          uploadAction ?? findSlashAction(generated, "Attachment"),
        );
      };
    }
    if (isSlashGroup(item)) return item;

    const leaf = item as SlashLeaf;
    const next: SlashLeaf = { ...leaf };
    if (Array.isArray(leaf.subMenu)) {
      next.subMenu = rewireSlashNewDocToUpload(leaf.subMenu, uploadAction);
    }
    if (leaf.name === "New Doc") {
      next.action = uploadAction;
      next.description = "Attach a file to document.";
    }
    return next;
  });
}

function hideImportDocExtras(scope: ParentNode): void {
  for (const btn of scope.querySelectorAll("icon-button")) {
    const label = (btn.getAttribute("text") ?? "").trim();
    if (label === "Notion" || label.startsWith("Coming soon")) {
      (btn as HTMLElement).hidden = true;
    }
  }

  for (const el of scope.querySelectorAll("div")) {
    if (el.classList.contains("container") || el.classList.contains("button-container")) {
      continue;
    }
    const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (text.startsWith("AFFiNE will") || /Provide feedback/i.test(text)) {
      el.hidden = true;
    }
  }

  for (const container of scope.querySelectorAll(".button-container")) {
    const buttons = [...container.querySelectorAll("icon-button")] as HTMLElement[];
    if (buttons.length > 0 && buttons.every((button) => button.hidden)) {
      (container as HTMLElement).hidden = true;
    }
  }
}

/**
 * Der Import-Dialog ist ein AFFiNE-Lit-Element (import-doc). In EasyERP
 * bleiben nur HTML- und Markdown-Dateien; Notion, Coming soon und der
 * AFFiNE-Werbetext gehoeren nicht zum Produkt.
 */
export function sanitizeImportDocDialog(
  root: ParentNode | Element | null | undefined,
): void {
  if (!root) return;

  if (root instanceof Element && root.localName === "import-doc") {
    hideImportDocExtras(root.shadowRoot ?? root);
    return;
  }

  if ("querySelectorAll" in root) {
    const hosted = root.querySelectorAll("import-doc");
    if (hosted.length > 0) {
      hosted.forEach((host) => hideImportDocExtras(host.shadowRoot ?? host));
      return;
    }
  }

  hideImportDocExtras(root);
}

export function patchImportDocDialog(): void {
  if (typeof customElements === "undefined") return;
  const Ctor = customElements.get("import-doc") as
    | (CustomElementConstructor & {
        prototype: {
          updated?: (changed: unknown) => void;
          __eeImportPatched?: boolean;
        };
      })
    | undefined;
  if (!Ctor?.prototype || Ctor.prototype.__eeImportPatched) return;
  Ctor.prototype.__eeImportPatched = true;
  const originalUpdated = Ctor.prototype.updated;
  Ctor.prototype.updated = function patchedImportDocUpdated(
    this: HTMLElement,
    changed: unknown,
  ) {
    originalUpdated?.call(this, changed);
    sanitizeImportDocDialog(this);
  };
}

export function formatNotesDate(
  date: Date,
  locale: string,
  withTime = false,
): string {
  const loc = locale.trim() || "de-AT";
  const options: Intl.DateTimeFormatOptions = withTime
    ? {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }
    : { year: "numeric", month: "2-digit", day: "2-digit" };
  return new Intl.DateTimeFormat(loc, options).format(date);
}

function dateForSlashName(name: string): Date {
  const date = new Date();
  if (name === "Tomorrow") date.setDate(date.getDate() + 1);
  if (name === "Yesterday") date.setDate(date.getDate() - 1);
  return date;
}

const USER_CONTENT_SELECTOR =
  "rich-text, .inline-editor, affine-paragraph, [contenteditable='true']";

let originalSlashItems: SlashMenuEntry[] | null = null;
let chromeObserver: MutationObserver | null = null;
let chromeTranslate: SlashTranslate | null = null;

function tr(t: SlashTranslate, key: string, fallback: string): string {
  const slash = t(`notes.editor.slash.${key}`);
  if (slash && !slash.startsWith("notes.editor.slash.")) return slash;
  const chrome = t(`notes.editor.chrome.${key}`);
  if (chrome && !chrome.startsWith("notes.editor.chrome.")) return chrome;
  return fallback;
}

export function translateSlashLabel(english: string, t: SlashTranslate): string {
  const key = SLASH_STRING_KEYS[english] ?? CHROME_STRING_KEYS[english];
  if (key) return tr(t, key, english);
  for (const prefix of SLASH_PREFIXES) {
    if (english.startsWith(prefix.english)) {
      return `${tr(t, prefix.key, prefix.english)}${english.slice(prefix.english.length)}`;
    }
  }
  return english;
}

export function translateSlashMenuTree(
  items: SlashMenuEntry[],
  t: SlashTranslate,
  locale = "de-AT",
): SlashMenuEntry[] {
  return items.map((item) => {
    if (typeof item === "function") {
      return (ctx: unknown) => translateSlashMenuTree(item(ctx), t, locale);
    }
    if ("groupName" in item && typeof item.groupName === "string") {
      return { ...item, groupName: translateSlashLabel(item.groupName, t) };
    }

    const leaf = item as SlashLeaf;
    const next: SlashLeaf = { ...leaf };
    const englishName = typeof leaf.name === "string" ? leaf.name : "";
    if (englishName) {
      const aliases = new Set(leaf.alias ?? []);
      aliases.add(englishName);
      next.alias = [...aliases];
      next.name = translateSlashLabel(englishName, t);
    }
    if (DATE_ITEM_NAMES.has(englishName)) {
      const formatted = formatNotesDate(
        dateForSlashName(englishName),
        locale,
        englishName === "Now",
      );
      next.description = formatted;
      next.action = (ctx: unknown) => {
        const slash = ctx as {
          rootComponent?: { host?: unknown };
          model?: unknown;
        };
        void import("@blocksuite/affine-components/rich-text").then((mod) => {
          const insert = mod.insertContent as (
            host: unknown,
            model: unknown,
            text: string,
          ) => void;
          if (slash.rootComponent?.host && slash.model) {
            insert(slash.rootComponent.host, slash.model, formatted);
          }
        });
      };
    } else if (typeof leaf.description === "string") {
      next.description = translateSlashLabel(leaf.description, t);
    }
    if (Array.isArray(leaf.subMenu)) {
      next.subMenu = translateSlashMenuTree(leaf.subMenu, t, locale);
    }
    return next;
  });
}

type SlashMenuWidgetCtor = {
  DEFAULT_CONFIG: { items: SlashMenuEntry[]; [key: string]: unknown };
};

type SlashMenuWidgetEl = HTMLElement & {
  config?: { items: SlashMenuEntry[]; [key: string]: unknown };
};

/**
 * Uebersetzt das Slash-Menue der bereits registrierten BlockSuite-Widgets.
 * Darf erst nach `blocks.effects()` laufen -- vorher existiert das Custom
 * Element nicht. Ohne Editor-Host wird nur DEFAULT_CONFIG gesetzt; mit
 * Host auch die bereits gemountete Instanz (constructor kopiert die Config
 * per Referenz, ein kompletter Object-Replace wuerde sie abkoppeln).
 */
export function applyBlockSuiteSlashLocale(
  t: SlashTranslate,
  editorHost?: ParentNode | null,
  locale = "de-AT",
): void {
  const Ctor = customElements.get("affine-slash-menu-widget") as
    | SlashMenuWidgetCtor
    | undefined;
  if (!Ctor?.DEFAULT_CONFIG?.items) return;

  if (!originalSlashItems) {
    originalSlashItems = Ctor.DEFAULT_CONFIG.items.slice();
  }

  const localized = translateSlashMenuTree(
    rewireSlashNewDocToUpload(omitHiddenSlashMenuItems(originalSlashItems)),
    t,
    locale,
  );
  Ctor.DEFAULT_CONFIG.items = localized;

  const widget = editorHost?.querySelector?.(
    "affine-slash-menu-widget",
  ) as SlashMenuWidgetEl | null;
  if (widget?.config) {
    widget.config = { ...widget.config, items: localized };
  }
}

type EditorStd = {
  getService?: (flavour: string) =>
    | {
        placeholderGenerator?: (model: { type: string }) => string;
        initDatabaseBlock?: (...args: unknown[]) => void;
        __eeLocalePatched?: boolean;
      }
    | null;
};

type EditorHost = ParentNode & {
  std?: EditorStd;
  style?: CSSStyleDeclaration;
  querySelector?: typeof Document.prototype.querySelector;
  querySelectorAll?: typeof Document.prototype.querySelectorAll;
};

function resolveStd(host?: ParentNode | null): EditorStd | null {
  const root = host as EditorHost | null;
  if (root?.std) return root.std;
  const editor = root?.querySelector?.("page-editor, editor-host") as EditorHost | null;
  return editor?.std ?? null;
}

function applyParagraphPlaceholders(t: SlashTranslate, host?: ParentNode | null): void {
  const service = resolveStd(host)?.getService?.("affine:paragraph");
  if (!service) return;
  service.placeholderGenerator = (model) => {
    if (model.type === "text") {
      return tr(t, "placeholder", "Type '/' for commands");
    }
    const headings: Record<string, string> = {
      h1: "heading1",
      h2: "heading2",
      h3: "heading3",
      h4: "heading4",
      h5: "heading5",
      h6: "heading6",
    };
    const key = headings[model.type];
    return key ? tr(t, key, model.type) : "";
  };
  host?.querySelectorAll?.("affine-paragraph").forEach((el) => {
    (el as HTMLElement & { requestUpdate?: () => void }).requestUpdate?.();
  });
}

function applyUntitledCssVar(t: SlashTranslate, host?: ParentNode | null): void {
  const value = JSON.stringify(tr(t, "untitled", "Untitled"));
  const el = host instanceof HTMLElement ? host : null;
  const noteEditor =
    el?.closest?.(".blocksuite-note-editor") ??
    document.querySelector(".blocksuite-note-editor");
  el?.style.setProperty("--notes-bs-untitled", value);
  if (noteEditor instanceof HTMLElement) {
    noteEditor.style.setProperty("--notes-bs-untitled", value);
  }
}

function localizeFreshDatabase(
  model: {
    views?: Array<{ name?: string }>;
    columns?: Array<{ name?: string; data?: { options?: Array<{ value?: string }> } }>;
    children?: Array<{ text?: { toString?: () => string; replace?: (from: number, len: number, text: string) => void } }>;
  } | null,
  t: SlashTranslate,
): void {
  if (!model) return;
  for (const view of model.views ?? []) {
    if (view.name === "Table View") view.name = tr(t, "tableView", view.name);
    if (view.name === "Kanban View") view.name = tr(t, "kanbanView", view.name);
  }
  for (const column of model.columns ?? []) {
    if (column.name === "Title") column.name = tr(t, "titleColumn", column.name);
    if (column.name === "Status") column.name = tr(t, "statusColumn", column.name);
    for (const option of column.data?.options ?? []) {
      if (option.value === "TODO") option.value = tr(t, "statusTodo", option.value);
      if (option.value === "In Progress") option.value = tr(t, "statusInProgress", option.value);
      if (option.value === "Done") option.value = tr(t, "statusDone", option.value);
    }
  }
  for (const child of model.children ?? []) {
    const text = child.text?.toString?.() ?? "";
    const match = /^Task (\d+)$/.exec(text);
    if (match && child.text?.replace) {
      const label = t("notes.editor.chrome.task", { n: match[1] });
      child.text.replace(
        0,
        text.length,
        label.startsWith("notes.editor.chrome.") ? `Task ${match[1]}` : label,
      );
    }
  }
}

function patchDatabaseInit(t: SlashTranslate, host?: ParentNode | null): void {
  const service = resolveStd(host)?.getService?.("affine:database");
  if (!service?.initDatabaseBlock || service.__eeLocalePatched) return;
  const original = service.initDatabaseBlock.bind(service);
  service.initDatabaseBlock = (...args: unknown[]) => {
    original(...args);
    const doc = args[0] as {
      getBlock?: (id: string) => { model?: Parameters<typeof localizeFreshDatabase>[0] };
    };
    const databaseId = args[2];
    if (typeof databaseId === "string") {
      localizeFreshDatabase(doc.getBlock?.(databaseId)?.model ?? null, t);
    }
  };
  service.__eeLocalePatched = true;
}

function applyViewDefaultNames(t: SlashTranslate): void {
  void import("@blocksuite/data-view/view-presets")
    .then((mod) => {
      const table = (mod.viewPresets?.tableViewMeta as { model?: { defaultName?: string } } | undefined)
        ?.model;
      const kanban = (mod.viewPresets?.kanbanViewMeta as { model?: { defaultName?: string } } | undefined)
        ?.model;
      if (table) table.defaultName = tr(t, "tableView", "Table View");
      if (kanban) kanban.defaultName = tr(t, "kanbanView", "Kanban View");
    })
    .catch(() => undefined);
}

function relabelCountedChrome(trimmed: string, t: SlashTranslate): string | null {
  const shown = /^(\d+) shown$/.exec(trimmed);
  if (shown) {
    const label = t("notes.editor.chrome.shown", { n: shown[1] });
    return label.startsWith("notes.editor.chrome.") ? `${shown[1]} sichtbar` : label;
  }
  if (trimmed === "1 filter") {
    const label = t("notes.editor.chrome.filterOne");
    return label.startsWith("notes.editor.chrome.") ? "1 Filter" : label;
  }
  const filters = /^(\d+) filters$/.exec(trimmed);
  if (filters) {
    const label = t("notes.editor.chrome.filtersN", { n: filters[1] });
    return label.startsWith("notes.editor.chrome.") ? `${filters[1]} Filter` : label;
  }
  if (trimmed === "1 sort") {
    const label = t("notes.editor.chrome.sortOne");
    return label.startsWith("notes.editor.chrome.") ? "1 Sortierung" : label;
  }
  const sorts = /^(\d+) sorts$/.exec(trimmed);
  if (sorts) {
    const label = t("notes.editor.chrome.sortsN", { n: sorts[1] });
    return label.startsWith("notes.editor.chrome.") ? `${sorts[1]} Sortierungen` : label;
  }
  return null;
}

function relabelChromeText(node: Text, t: SlashTranslate): void {
  const parent = node.parentElement;
  if (!parent || parent.closest(USER_CONTENT_SELECTOR)) return;
  const raw = node.textContent;
  if (!raw) return;
  const trimmed = raw.trim();
  const counted = relabelCountedChrome(trimmed, t);
  if (counted) {
    node.textContent = raw.replace(trimmed, counted);
    return;
  }
  if (!CHROME_SAFE_FOR_DOM.has(trimmed) && trimmed !== "Copy") return;
  if (trimmed === "Copy" && !parent.closest("affine-menu, .affine-menu, affine-menu-action")) {
    return;
  }
  const translated = translateSlashLabel(trimmed, t);
  if (translated !== trimmed) {
    node.textContent = raw.replace(trimmed, translated);
  }
}

export function relabelBlockSuiteChrome(root: ParentNode, t: SlashTranslate): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    if (current instanceof Text) relabelChromeText(current, t);
    current = walker.nextNode();
  }
}

function startChromeObserver(t: SlashTranslate): void {
  chromeTranslate = t;
  if (chromeObserver) return;
  chromeObserver = new MutationObserver((mutations) => {
    if (!chromeTranslate) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof HTMLElement) {
          relabelBlockSuiteChrome(node, chromeTranslate);
          sanitizeImportDocDialog(node);
        } else if (node instanceof Text) relabelChromeText(node, chromeTranslate);
      }
    }
  });
  chromeObserver.observe(document.body, { childList: true, subtree: true });
}

/**
 * Slash-Menue, Platzhalter, Tabellen-Chrome und Standarddaten der
 * eingefuegten Tabelle -- alles, was BlockSuite 0.19.5 fest auf Englisch
 * ausliefert. Darf erst nach blocks.effects() und PageEditor-Mount laufen.
 */
export function applyBlockSuiteUiLocale(
  t: SlashTranslate,
  editorHost?: ParentNode | null,
  locale = "de-AT",
): void {
  installNotesFilePicker();
  applyBlockSuiteSlashLocale(t, editorHost, locale);
  applyParagraphPlaceholders(t, editorHost);
  applyUntitledCssVar(t, editorHost);
  applyViewDefaultNames(t);
  patchDatabaseInit(t, editorHost);
  patchImportDocDialog();
  if (editorHost) relabelBlockSuiteChrome(editorHost, t);
  startChromeObserver(t);
}
