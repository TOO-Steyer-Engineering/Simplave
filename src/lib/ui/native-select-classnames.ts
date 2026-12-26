const SELECT_CHROME =
  /^(ui-input|!?border|!?border-\S+|rounded\S*|px-\S+|py-\S+|bg-\S+|ring\S*|shadow\S*|h-\S+|text-\S+|font-\S+)$/;

/**
 * Caller already paints a box — do not stack default rounded-lg/border on top.
 * `border-[color:…]` (formSheetControlClass) only tints the existing box.
 */
const REPLACEMENT_CHROME =
  /(?:^|\s)(?:ui-input|!?border(?:-(?!\[color:)\S+)?|rounded\S*)(?:\s|$)/;

/** Height-only classNames (e.g. `h-10`) must keep NativeSelect's default radius/border. */
export function nativeSelectUsesDefaultChrome(selectClassName?: string): boolean {
  if (!selectClassName?.trim()) return true;
  return !REPLACEMENT_CHROME.test(selectClassName);
}

/** Trennt Wrapper-Layout von Control-Chrome, damit NativeSelect keinen Doppelrahmen bekommt. */
export function splitNativeSelectClassName(className?: string): { wrapper: string; select: string } {
  if (!className?.trim()) return { wrapper: "", select: "" };
  const wrapper: string[] = [];
  const select: string[] = [];
  for (const token of className.split(/\s+/).filter(Boolean)) {
    if (SELECT_CHROME.test(token)) select.push(token);
    else wrapper.push(token);
  }
  return { wrapper: wrapper.join(" "), select: select.join(" ") };
}
