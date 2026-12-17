import type { ReactNode } from "react";

export default function LinkifiedText({ text }: { text: string }) {
  const urlPattern = /https?:\/\/[^\s<>"']+/gi;
  const parts: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = urlPattern.exec(text)) !== null) {
    const rawUrl = match[0];
    let url = rawUrl;
    while (/[.,!?;:。、，！？」』】]$/.test(url)) url = url.slice(0, -1);
    while (url.endsWith(")") && (url.match(/\)/g)?.length ?? 0) > (url.match(/\(/g)?.length ?? 0)) url = url.slice(0, -1);
    const trailingText = rawUrl.slice(url.length);

    parts.push(text.slice(cursor, match.index));
    parts.push(
      <a
        key={`url-${match.index}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-[var(--color-primary)] underline underline-offset-2"
      >
        {url}
      </a>
    );
    if (trailingText) parts.push(trailingText);
    cursor = match.index + rawUrl.length;
  }

  parts.push(text.slice(cursor));
  return <>{parts}</>;
}
