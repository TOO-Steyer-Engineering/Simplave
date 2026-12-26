"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type LegalDocumentContentProps = {
  title: string;
  contentMarkdown: string;
  summary?: string | null;
  showTitle?: boolean;
};

function renderInlineMarkdown(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  );
}

function parseTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableRow(line: string) {
  return line.trim().startsWith("|");
}

function isTableSeparator(line: string) {
  return /^\|[\s\-:|]+\|$/.test(line.trim());
}

function columnWidthClass(columnCount: number) {
  if (columnCount === 2) return "w-1/2";
  if (columnCount === 3) return "w-1/3";
  if (columnCount === 4) return "w-1/4";
  return undefined;
}

function renderMarkdownTable(lines: string[], key: number) {
  const rows = lines.map(parseTableRow);
  const [header, ...body] = rows;
  const columnCount = header.length;
  const widthClass = columnWidthClass(columnCount);

  return (
    <Table key={key} className="table-fixed">
      <TableHeader>
        <TableRow>
          {header.map((cell, index) => (
            <TableHead key={index} className={`whitespace-normal ${widthClass ?? ""}`.trim()}>
              {renderInlineMarkdown(cell, `th-${key}-${index}`)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {body.map((row, rowIndex) => (
          <TableRow key={rowIndex}>
            {row.map((cell, cellIndex) => (
              <TableCell key={cellIndex} className="whitespace-normal">
                {renderInlineMarkdown(cell, `td-${key}-${rowIndex}-${cellIndex}`)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Simple markdown-like rendering: # heading, **bold**, paragraphs, tables */
function renderSimpleMarkdown(text: string) {
  if (!text?.trim()) return <em className="text-muted-foreground">Kein Inhalt hinterlegt.</em>;
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let key = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isTableRow(line)) {
      const tableLines: string[] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        if (!isTableSeparator(lines[i])) {
          tableLines.push(lines[i]);
        }
        i++;
      }
      i--;
      if (tableLines.length > 0) {
        elements.push(renderMarkdownTable(tableLines, key++));
      }
      continue;
    }
    // Aufzählungslisten (- oder *) zu einem <ul> zusammenfassen.
    if (/^\s*[-*]\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      i--;
      elements.push(
        <ul key={key++} className="list-disc space-y-1 pl-5 leading-relaxed">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item, `li-${key}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (line.startsWith("### ")) {
      elements.push(
        <h4 key={key++} className="text-sm font-semibold leading-snug">
          {line.slice(4)}
        </h4>,
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h3 key={key++} className="text-sm font-semibold leading-snug">
          {line.slice(3)}
        </h3>,
      );
    } else if (line.startsWith("# ")) {
      elements.push(
        <h2 key={key++} className="text-base font-semibold leading-snug">
          {line.slice(2)}
        </h2>,
      );
    } else if (line.trim()) {
      elements.push(
        <p key={key++} className="leading-relaxed">
          {renderInlineMarkdown(line, `p-${key}`)}
        </p>,
      );
    } else {
      elements.push(<br key={key++} />);
    }
  }
  return <>{elements}</>;
}

export function LegalDocumentContent({
  title,
  contentMarkdown,
  summary,
  showTitle = true,
}: LegalDocumentContentProps) {
  return (
    <article className="max-w-none space-y-4 text-sm leading-relaxed text-foreground">
      {showTitle ? <p className="text-lg font-semibold leading-snug">{title}</p> : null}
      {summary ? <p className="text-muted-foreground">{summary}</p> : null}
      <div className="space-y-3">{renderSimpleMarkdown(contentMarkdown)}</div>
    </article>
  );
}
