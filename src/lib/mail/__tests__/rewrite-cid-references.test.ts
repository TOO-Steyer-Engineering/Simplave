import { describe, expect, it } from "vitest";

import { rewriteMailCidReferences } from "../rewrite-cid-references";

describe("rewriteMailCidReferences", () => {
  const attachments = [
    {
      id: "fd085c80-8e57-443f-82a8-38d1b0753e1d",
      filename: "img_c27d9d2e-3046-4ace-b639-402be8491e49.png",
      content_id: "<img_c27d9d2e-3046-4ace-b639-402be8491e49.png>",
      download_status: "stored" as const,
    },
    {
      id: "ac925fc7-df8d-4ea0-a85d-e82d1940b1e6",
      filename: "img_e64d355c-f9f1-48a3-992a-2890cf27c7d4.png",
      content_id: null,
      download_status: "stored" as const,
    },
    {
      id: "pending-1",
      filename: "pending.png",
      content_id: "pending.png",
      download_status: "pending" as const,
    },
  ];

  it("ersetzt cid-src anhand content_id (mit spitzen Klammern)", () => {
    const html =
      '<img src="cid:img_c27d9d2e-3046-4ace-b639-402be8491e49.png" alt="Employee photo">';
    expect(rewriteMailCidReferences(html, attachments)).toBe(
      '<img src="/api/mail/attachments/fd085c80-8e57-443f-82a8-38d1b0753e1d?inline=1" alt="Employee photo">',
    );
  });

  it("fällt auf Dateiname zurück, wenn content_id fehlt", () => {
    const html =
      '<img src="cid:img_e64d355c-f9f1-48a3-992a-2890cf27c7d4.png" alt="Linkedin Icon">';
    expect(rewriteMailCidReferences(html, attachments)).toContain(
      "/api/mail/attachments/ac925fc7-df8d-4ea0-a85d-e82d1940b1e6?inline=1",
    );
  });

  it("lässt unbekannte und noch nicht gespeicherte cid-Referenzen unverändert", () => {
    const html =
      '<img src="cid:missing.png"><img src="cid:pending.png">';
    expect(rewriteMailCidReferences(html, attachments)).toBe(html);
  });

  it("ersetzt auch cid in CSS url() und href", () => {
    const html =
      'url(cid:img_c27d9d2e-3046-4ace-b639-402be8491e49.png) <a href="cid:img_e64d355c-f9f1-48a3-992a-2890cf27c7d4.png">x</a>';
    const out = rewriteMailCidReferences(html, attachments);
    expect(out).toContain("/api/mail/attachments/fd085c80-8e57-443f-82a8-38d1b0753e1d?inline=1");
    expect(out).toContain("/api/mail/attachments/ac925fc7-df8d-4ea0-a85d-e82d1940b1e6?inline=1");
  });
});
