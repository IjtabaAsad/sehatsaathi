import { Fragment } from "react";

function renderBoldInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[#28030F]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function SimpleClinicalMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#28030F]" dir="ltr">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith("# ")) {
          return (
            <h2
              key={idx}
              className="font-editorial border-b border-[#EFE7E0] pb-2 text-xl text-[#28030F]"
            >
              {line.slice(2)}
            </h2>
          );
        }

        if (line.startsWith("## ")) {
          return (
            <h3
              key={idx}
              className="pt-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#2B6433]"
            >
              {line.slice(3)}
            </h3>
          );
        }

        if (line.startsWith("> ")) {
          return (
            <div
              key={idx}
              className="mt-3 rounded-xl border border-[#EFE7E0] bg-[#F9F4F1] p-3.5 text-xs text-[#755760]"
            >
              {renderBoldInline(line.slice(2))}
            </div>
          );
        }

        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2.5 ps-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2B6433]" />
              <span>{renderBoldInline(line.slice(2))}</span>
            </div>
          );
        }

        return <p key={idx}>{renderBoldInline(line)}</p>;
      })}
    </div>
  );
}
