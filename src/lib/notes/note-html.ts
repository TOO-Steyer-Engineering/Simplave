/**
 * TipTap-JSON → HTML ohne DOM.
 *
 * Warum: generateHTML()/DOMSerializer brauchen ein Document. Unter Domino im
 * Next.js-Serverprozess scheitert das an `instanceof`/`createDocument`
 * (Prod-Logs: "Right-hand side of 'instanceof' is not an object"). Deshalb
 * hier eine reine String-Ableitung aus dem JSON, den y-prosemirror liefert.
 * Muss dieselben Knoten/Attribute abdecken wie notesEditorExtensions().
 */
import type { JSONContent } from "@tiptap/core";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderMarks(text: string, marks: NonNullable<JSONContent["marks"]> | undefined): string {
  let html = escapeHtml(text);
  if (!marks || marks.length === 0) return html;

  // TipTap speichert Marks von aussen nach innen in der typischen
  // Anwendungsreihenfolge; wir wickeln in derselben Reihenfolge.
  for (const mark of marks) {
    switch (mark.type) {
      case "bold":
        html = `<strong>${html}</strong>`;
        break;
      case "italic":
        html = `<em>${html}</em>`;
        break;
      case "strike":
        html = `<s>${html}</s>`;
        break;
      case "code":
        html = `<code>${html}</code>`;
        break;
      case "link": {
        const href = escapeHtml(String(mark.attrs?.href ?? ""));
        const target = mark.attrs?.target ? ` target="${escapeHtml(String(mark.attrs.target))}"` : "";
        const rel = mark.attrs?.rel ? ` rel="${escapeHtml(String(mark.attrs.rel))}"` : "";
        html = `<a href="${href}"${target}${rel}>${html}</a>`;
        break;
      }
      default:
        break;
    }
  }
  return html;
}

function renderChildren(node: JSONContent): string {
  return (node.content ?? []).map(renderJsonNode).join("");
}

export function renderJsonNode(node: JSONContent): string {
  switch (node.type) {
    case "doc":
      return renderChildren(node);
    case "text":
      return renderMarks(node.text ?? "", node.marks);
    case "paragraph":
      return `<p>${renderChildren(node)}</p>`;
    case "heading": {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      return `<h${level}>${renderChildren(node)}</h${level}>`;
    }
    case "bulletList":
      return `<ul>${renderChildren(node)}</ul>`;
    case "orderedList":
      return `<ol>${renderChildren(node)}</ol>`;
    case "listItem":
      return `<li>${renderChildren(node)}</li>`;
    case "taskList":
      return `<ul data-type="taskList">${renderChildren(node)}</ul>`;
    case "taskItem": {
      const checked = node.attrs?.checked ? "true" : "false";
      return `<li data-checked="${checked}" data-type="taskItem">${renderChildren(node)}</li>`;
    }
    case "blockquote":
      return `<blockquote>${renderChildren(node)}</blockquote>`;
    case "codeBlock":
      return `<pre><code>${renderChildren(node)}</code></pre>`;
    case "hardBreak":
      return "<br>";
    case "horizontalRule":
      return "<hr>";
    case "image": {
      const src = escapeHtml(String(node.attrs?.src ?? ""));
      const alt = escapeHtml(String(node.attrs?.alt ?? ""));
      const title = node.attrs?.title
        ? ` title="${escapeHtml(String(node.attrs.title))}"`
        : "";
      return `<img src="${src}" alt="${alt}"${title}>`;
    }
    case "table":
      return `<table>${renderChildren(node)}</table>`;
    case "tableRow":
      return `<tr>${renderChildren(node)}</tr>`;
    case "tableHeader":
      return `<th>${renderChildren(node)}</th>`;
    case "tableCell":
      return `<td>${renderChildren(node)}</td>`;
    default:
      return renderChildren(node);
  }
}

export function jsonContentToHtml(doc: JSONContent): string {
  return renderJsonNode(doc);
}
