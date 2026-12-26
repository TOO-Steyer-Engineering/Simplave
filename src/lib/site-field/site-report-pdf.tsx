import "server-only";

import type { CSSProperties, ReactNode } from "react";
import { render } from "takumi-pdf";

import { INTER_FONT_FAMILIES, loadInterFonts } from "@/lib/pdf/inter-fonts.server";

import type { SiteReportModel } from "./site-report-model";

/** Texte des PDFs in der Sprache des Mandanten (vom Aufrufer übersetzt). */
export type SiteReportPdfLabels = {
  title: string;
  page: string;
  of: string;
  project: string;
  client: string;
  siteLead: string;
  weather: string;
  workHours: string;
  crew: string;
  company: string;
  trade: string;
  persons: string;
  hours: string;
  total: string;
  works: string;
  time: string;
  room: string;
  work: string;
  phaseDone: string;
  obstructions: string;
  newTasks: string;
  openTasks: string;
  task: string;
  assignee: string;
  due: string;
  photos: string;
  progress: string;
  phase: string;
  roomStatus: string;
  plan: string;
  note: string;
  signLead: string;
  signClient: string;
  nothing: string;
  draft: string;
};

export type SiteReportPdfPlanRoom = { name: string; x: number; y: number; w: number; h: number; tone: "none" | "open" | "progress" | "done" };

export type SiteReportPdfInput = {
  model: SiteReportModel;
  labels: SiteReportPdfLabels;
  reportNo: number | null;
  dateLong: string;
  company: { name: string; addressLine: string; legalLine: string; logo: { src: string; data: Uint8Array } | null };
  brandColor: string;
  project: { label: string; client: string | null; address: string | null };
  siteLead: string | null;
  photos: { id: string; src: string; data: Uint8Array; no: number; caption: string }[];
  plan: { name: string; src: string; data: Uint8Array; aspect: number; rooms: SiteReportPdfPlanRoom[]; pins: { no: number; x: number; y: number }[] } | null;
  formatDate: (iso: string) => string;
  /** Entwurf: Wasserzeichen-Hinweis im Kopf. */
  draft: boolean;
};

const INK = "#1d1f20";
const MUTED = "#6b6b70";
const RULE = "#d4d4d5";
const RULE_SOFT = "#ececed";

function mix(hex: string, pct: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (pct / 100) + 255 * (1 - pct / 100));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function darken(hex: string, pct: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (pct / 100));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function H({ children, color }: { children: ReactNode; color: string }) {
  return (
    <div style={{ marginTop: 14, marginBottom: 5, fontSize: 10.5, fontWeight: 700, letterSpacing: 0.4, color, textTransform: "uppercase" }}>
      {children}
    </div>
  );
}

function Cell({ children, w, right, head, bold }: { children?: ReactNode; w: string; right?: boolean; head?: boolean; bold?: boolean }) {
  const style: CSSProperties = {
    width: w,
    paddingTop: head ? 2 : 4,
    paddingBottom: head ? 3 : 4,
    paddingRight: 6,
    textAlign: right ? "right" : "left",
    fontSize: head ? 8 : 9,
    color: head ? MUTED : INK,
    fontWeight: head || bold ? 600 : 400,
  };
  return <div style={style}>{children}</div>;
}

function Row({ children, head, last }: { children: ReactNode; head?: boolean; last?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        borderBottom: last ? "none" : `1px solid ${head ? RULE : RULE_SOFT}`,
        breakInside: "avoid",
      }}
    >
      {children}
    </div>
  );
}

function Nr({ n, color }: { n: number; color: string }) {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 13,
        height: 13,
        borderRadius: 7,
        backgroundColor: color,
        color: "#ffffff",
        fontSize: 7.5,
        fontWeight: 700,
        marginLeft: 4,
      }}
    >
      {String(n)}
    </span>
  );
}

function SiteReportDocument(p: SiteReportPdfInput) {
  const { model, labels: L } = p;
  const ink = darken(p.brandColor, 68);
  const tint = mix(p.brandColor, 10);
  const meta: [string, string][] = [
    [L.project, p.project.label],
    [L.client, p.project.client ?? "—"],
    [L.siteLead, p.siteLead ?? "—"],
  ];
  if (model.parts.weather) {
    meta.push([L.weather, model.weather ?? "—"], [L.workHours, model.workHours ?? "—"]);
  }
  if (p.project.address) meta.push(["", p.project.address]);

  const toneBg: Record<SiteReportPdfPlanRoom["tone"], string> = {
    none: "transparent",
    open: "#ffffff",
    progress: mix(p.brandColor, 22),
    done: mix(p.brandColor, 55),
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", fontSize: 9.5, color: INK, lineHeight: 1.35 }}>
      <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", backgroundColor: "#f6f6f7", borderRadius: 3, padding: "8px 10px" }}>
        {meta.map(([k, v], i) => (
          <div key={i} style={{ width: "33.3%", paddingRight: 10, paddingBottom: 4 }}>
            <div style={{ fontSize: 8, color: MUTED }}>{k || " "}</div>
            <div style={{ fontSize: 9.5, fontWeight: 600 }}>{v}</div>
          </div>
        ))}
      </div>

      {model.parts.crew ? (
        <>
          <H color={ink}>{L.crew}</H>
          {model.crew.length === 0 ? (
            <div style={{ color: MUTED }}>{L.nothing}</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Row head>
                <Cell w="40%" head>{L.company}</Cell>
                <Cell w="34%" head>{L.trade}</Cell>
                <Cell w="13%" head right>{L.persons}</Cell>
                <Cell w="13%" head right>{L.hours}</Cell>
              </Row>
              {model.crew.map((row, i) => (
                <Row key={i}>
                  <Cell w="40%">{row.company}</Cell>
                  <Cell w="34%">{row.trade || "—"}</Cell>
                  <Cell w="13%" right>{String(row.persons)}</Cell>
                  <Cell w="13%" right>{row.hours === null ? "—" : row.hours.toLocaleString("de-DE")}</Cell>
                </Row>
              ))}
              <Row last>
                <Cell w="74%" bold>{L.total}</Cell>
                <Cell w="13%" right bold>{String(model.crewTotal)}</Cell>
                <Cell w="13%" />
              </Row>
            </div>
          )}
        </>
      ) : null}

      {model.parts.works ? (
        <>
          <H color={ink}>{L.works}</H>
          {model.works.length === 0 ? (
            <div style={{ color: MUTED }}>{L.nothing}</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Row head>
                <Cell w="9%" head>{L.time}</Cell>
                <Cell w="21%" head>{L.room}</Cell>
                <Cell w="17%" head>{L.trade}</Cell>
                <Cell w="53%" head>{L.work}</Cell>
              </Row>
              {model.works.map((w, i) => (
                <Row key={i}>
                  <Cell w="9%">{w.time}</Cell>
                  <Cell w="21%">{w.room ?? "—"}</Cell>
                  <Cell w="17%">{w.trade ?? "—"}</Cell>
                  <div style={{ width: "53%", display: "flex", flexDirection: "row", alignItems: "center", paddingTop: 4, paddingBottom: 4, fontSize: 9 }}>
                    <span>{w.phaseDone ? `${L.phaseDone}: ${w.text}` : w.text}</span>
                    {w.no !== null ? <Nr n={w.no} color={ink} /> : null}
                  </div>
                </Row>
              ))}
            </div>
          )}
        </>
      ) : null}

      {model.parts.obstructions && model.obstructions.length > 0 ? (
        <>
          <H color={ink}>{L.obstructions}</H>
          {model.obstructions.map((o, i) => (
            <div
              key={i}
              style={{ borderLeft: "3px solid #c62828", backgroundColor: "#fdf1f1", padding: "5px 8px", marginBottom: 4, breakInside: "avoid" }}
            >
              <div style={{ fontWeight: 600, color: "#8e1b1b" }}>{[o.time, o.room].filter(Boolean).join(" · ")}</div>
              <div>{o.text}</div>
            </div>
          ))}
        </>
      ) : null}

      {model.parts.tasks && model.newTasks.length > 0 ? (
        <>
          <H color={ink}>{L.newTasks}</H>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Row head>
              <Cell w="24%" head>{L.room}</Cell>
              <Cell w="42%" head>{L.task}</Cell>
              <Cell w="20%" head>{L.assignee}</Cell>
              <Cell w="14%" head>{L.due}</Cell>
            </Row>
            {model.newTasks.map((task, i) => (
              <Row key={i}>
                <div style={{ width: "24%", display: "flex", flexDirection: "row", alignItems: "center", fontSize: 9, paddingTop: 4, paddingBottom: 4 }}>
                  <span>{task.room ?? "—"}</span>
                  {task.no !== null ? <Nr n={task.no} color={ink} /> : null}
                </div>
                <Cell w="42%">{task.title}</Cell>
                <Cell w="20%">{task.assignee ?? "—"}</Cell>
                <Cell w="14%">{task.dueDate ? p.formatDate(task.dueDate) : "—"}</Cell>
              </Row>
            ))}
          </div>
        </>
      ) : null}

      {model.parts.photos && p.photos.length > 0 ? (
        <>
          <H color={ink}>{L.photos}</H>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", marginLeft: -4, marginRight: -4 }}>
            {p.photos.map((ph) => (
              <div key={ph.id} style={{ width: "33.33%", padding: 4, display: "flex", flexDirection: "column", breakInside: "avoid" }}>
                {/* Ohne overflow/borderRadius: der Zuschnitt verschluckt Bilder in takumi. */}
                <div style={{ position: "relative", width: "100%", height: 150, display: "flex" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- PDF-Baustein, kein Next.js-Bild */}
                  <img src={ph.src} alt="" style={{ width: "100%", height: 150, objectFit: "cover" }} />
                  <div style={{ position: "absolute", left: 4, top: 4, display: "flex" }}>
                    <Nr n={ph.no} color={ink} />
                  </div>
                </div>
                <div style={{ fontSize: 8, color: "#424244", marginTop: 2 }}>{ph.caption}</div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {model.parts.progress && model.progress.length > 0 ? (
        <>
          <H color={ink}>{L.progress}</H>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Row head>
              <Cell w="30%" head>{L.room}</Cell>
              <Cell w="22%" head>{L.trade}</Cell>
              <Cell w="32%" head>{L.phase}</Cell>
              <Cell w="16%" head right>{L.roomStatus}</Cell>
            </Row>
            {model.progress.map((row, i) => (
              <Row key={i}>
                <Cell w="30%">{row.room}</Cell>
                <Cell w="22%">{row.trade ?? "—"}</Cell>
                <Cell w="32%">{row.phase}</Cell>
                <Cell w="16%" right>{`${row.percent} %`}</Cell>
              </Row>
            ))}
          </div>
        </>
      ) : null}

      {model.parts.plan && p.plan ? (
        // Überschrift und Plan bleiben zusammen auf einer Seite.
        <div style={{ display: "flex", flexDirection: "column", breakInside: "avoid" }}>
          <H color={ink}>{`${L.plan} · ${p.plan.name}`}</H>
          <div style={{ position: "relative", width: "100%", height: Math.round(680 / p.plan.aspect), border: `1px solid ${RULE}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- PDF-Baustein */}
            <img src={p.plan.src} alt="" style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }} />
            {p.plan.rooms.map((r, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: `${r.x}%`,
                  top: `${r.y}%`,
                  width: `${r.w}%`,
                  height: `${r.h}%`,
                  border: r.tone === "none" ? `1px dashed ${RULE}` : `1px solid ${darken(p.brandColor, 80)}`,
                  backgroundColor: toneBg[r.tone],
                  opacity: 0.85,
                }}
              />
            ))}
            {p.plan.pins.map((pin, i) => (
              <div key={`pin${i}`} style={{ position: "absolute", left: `${pin.x}%`, top: `${pin.y}%`, display: "flex", marginLeft: -10, marginTop: -7 }}>
                <Nr n={pin.no} color={ink} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {model.note ? (
        <>
          <H color={ink}>{L.note}</H>
          <div style={{ whiteSpace: "pre-wrap" }}>{model.note}</div>
        </>
      ) : null}

      {model.parts.tasks && model.openTasks.length > 0 ? (
        <>
          <H color={ink}>{L.openTasks}</H>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {model.openTasks.slice(0, 15).map((task, i) => (
              <Row key={i}>
                <Cell w="24%">{task.room ?? "—"}</Cell>
                <Cell w="42%">{task.title}</Cell>
                <Cell w="20%">{task.assignee ?? "—"}</Cell>
                <Cell w="14%">{task.dueDate ? p.formatDate(task.dueDate) : "—"}</Cell>
              </Row>
            ))}
          </div>
        </>
      ) : null}

      <div style={{ display: "flex", flexDirection: "row", marginTop: 44, breakInside: "avoid" }}>
        {[L.signLead, L.signClient].map((label, i) => (
          <div key={i} style={{ width: "50%", paddingRight: i === 0 ? 20 : 0, paddingLeft: i === 1 ? 20 : 0 }}>
            <div style={{ height: 36, borderBottom: `1px solid ${MUTED}`, backgroundColor: tint }} />
            <div style={{ fontSize: 8, color: MUTED, marginTop: 3 }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HeaderBand(p: SiteReportPdfInput) {
  return (
    <div style={{ display: "flex", flexDirection: "column", padding: "28px 42px 0 42px" }}>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          borderBottom: `2px solid ${p.brandColor}`,
          paddingBottom: 7,
        }}
      >
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
          {p.company.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- PDF-Baustein
            <img src={p.company.logo.src} alt="" style={{ height: 30, maxWidth: 120, objectFit: "contain", marginRight: 8 }} />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: INK }}>{p.company.name}</span>
            <span style={{ fontSize: 8, color: MUTED }}>{p.company.addressLine}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: INK }}>
            {p.reportNo !== null ? `${p.labels.title} Nr. ${p.reportNo}` : p.labels.title}
          </span>
          <span style={{ fontSize: 8.5, color: MUTED }}>
            {p.draft ? `${p.dateLong} · ${p.labels.draft}` : p.dateLong}
          </span>
        </div>
      </div>
    </div>
  );
}

function FooterBand(p: SiteReportPdfInput) {
  return (
    <div style={{ display: "flex", flexDirection: "row", justifyContent: "space-between", padding: "0 42px 20px 42px", fontSize: 7.5, color: "#8a8a8e" }}>
      <span>{p.company.legalLine}</span>
      <span style={{ display: "flex", flexDirection: "row" }}>
        <span>{`${p.labels.page} `}</span>
        <span className="pageNumber" />
        <span>{` ${p.labels.of} `}</span>
        <span className="totalPages" />
      </span>
    </div>
  );
}

export async function renderSiteReportPdf(input: SiteReportPdfInput): Promise<Uint8Array> {
  const fonts = await loadInterFonts();
  const images = [
    ...input.photos.map((ph) => ({ src: ph.src, data: ph.data })),
    ...(input.company.logo ? [input.company.logo] : []),
    ...(input.plan ? [{ src: input.plan.src, data: input.plan.data }] : []),
  ];
  return render(<SiteReportDocument {...input} />, {
    size: "a4",
    margin: { top: "auto", bottom: "auto", left: 42, right: 42 },
    header: <HeaderBand {...input} />,
    footer: <FooterBand {...input} />,
    fonts,
    images,
    fontFamilies: INTER_FONT_FAMILIES,
    metadata: {
      title: input.reportNo !== null ? `${input.labels.title} Nr. ${input.reportNo}` : input.labels.title,
      creator: "Simplave",
    },
  });
}
