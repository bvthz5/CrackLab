"use client";

import { Check, Copy, Info } from "lucide-react";
import { useState, type ReactNode } from "react";

type Block =
  | { readonly type: "code"; readonly language: string; readonly code: string }
  | { readonly type: "table"; readonly headers: readonly string[]; readonly rows: readonly (readonly string[])[] }
  | { readonly type: "heading"; readonly level: number; readonly text: string }
  | { readonly type: "callout"; readonly text: string }
  | { readonly type: "list"; readonly ordered: boolean; readonly items: readonly string[] }
  | { readonly type: "paragraph"; readonly text: string };

function parsePipeRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isSeparatorRow(line: string): boolean {
  const cells = parsePipeRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseMarkdownBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim() || "text";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Blockquote / Callout
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "callout", text: quoteLines.join(" ") });
      continue;
    }

    // Markdown pipe table
    if (trimmed.startsWith("|") && trimmed.endsWith("|") && i + 1 < lines.length) {
      const nextLine = (lines[i + 1] ?? "").trim();
      if (isSeparatorRow(nextLine)) {
        const headers = parsePipeRow(trimmed);
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length) {
          const rowLine = (lines[i] ?? "").trim();
          if (!rowLine.startsWith("|") || !rowLine.endsWith("|")) break;
          rows.push(parsePipeRow(rowLine));
          i += 1;
        }
        blocks.push({ type: "table", headers, rows });
        continue;
      }
    }

    // Subheadings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch && headingMatch[1] && headingMatch[2]) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const l = (lines[i] ?? "").trim();
        const m = /^[-*+]\s+(.+)$/.exec(l);
        if (!m || !m[1]) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const l = (lines[i] ?? "").trim();
        const m = /^\d+\.\s+(.+)$/.exec(l);
        if (!m || !m[1]) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (i < lines.length) {
      const l = (lines[i] ?? "").trim();
      if (
        !l ||
        l.startsWith("```") ||
        l.startsWith(">") ||
        /^#{1,4}\s+/.test(l) ||
        /^[-*+]\s+/.test(l) ||
        /^\d+\.\s+/.test(l) ||
        (l.startsWith("|") && l.endsWith("|"))
      ) {
        break;
      }
      paraLines.push(l);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    } else {
      i += 1;
    }
  }

  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={keyIdx++}
          className="rounded-md border border-[#E2E8F0] bg-[#F3F6FA] px-1.5 py-0.5 font-mono text-[12.5px] font-medium text-[#24429E]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={keyIdx++} className="font-semibold text-[#172033]">
          {token.slice(2, -2)}
        </strong>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function CodeBlock({ language, code }: { readonly language: string; readonly code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#162033] text-[#F1F5F9] shadow-2xs">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#11192A] px-3.5 py-2 text-[11px] text-[#94A3B8]">
        <span className="font-mono font-medium uppercase tracking-wider">{language}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? <Check className="h-3 w-3 text-[#4ADE80]" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content }: { readonly content: string }) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-3.5 text-[15px] leading-[1.72] text-[#334155]">
      {blocks.map((block, idx) => {
        if (block.type === "code") {
          return <CodeBlock key={idx} language={block.language} code={block.code} />;
        }

        if (block.type === "callout") {
          return (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-[#C7D6FE] bg-[#EDF2FF]/70 px-4 py-3 text-[14px] leading-relaxed text-[#1E3A8A]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3157C8]" />
              <div>{renderInline(block.text)}</div>
            </div>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-xl border border-[#E5EAF1] bg-white"
            >
              <table className="min-w-full divide-y divide-[#E5EAF1] text-left text-[13.5px]">
                <thead className="bg-[#F8FAFC]">
                  <tr>
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3.5 py-2.5 text-xs font-semibold text-[#172033]"
                      >
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F7]">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#F8FAFC]">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2.5 text-[#334155]">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "heading") {
          return (
            <h4
              key={idx}
              className="pt-2 font-display text-[15px] font-semibold text-[#172033]"
            >
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={idx}
              className={`${
                block.ordered ? "list-decimal" : "list-disc"
              } space-y-1.5 pl-5 text-[#334155] marker:text-[#64748B]`}
            >
              {block.items.map((item, iIdx) => (
                <li key={iIdx} className="pl-0.5">
                  {renderInline(item)}
                </li>
              ))}
            </Tag>
          );
        }

        return <p key={idx}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}
