const REMOTE_IMG_SRC = /<img\b[^>]*\bsrc\s*=\s*["']https?:\/\//i;

export function mailHtmlHasRemoteImages(html: string): boolean {
  return REMOTE_IMG_SRC.test(html);
}

/** Blockiert http(s)-Bilder, cid: und relative bleiben. */
export function stripRemoteMailImages(html: string): string {
  return html.replace(/<img\b([^>]*?)>/gi, (full, attrs: string) => {
    if (!/\bsrc\s*=\s*["']https?:\/\//i.test(attrs)) return full;
    return `<img${attrs.replace(/\bsrc\s*=\s*["'][^"']*["']/i, 'src="" data-remote-blocked="1"')}>`;
  });
}
