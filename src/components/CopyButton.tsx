import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

export function downloadTextFileLf(filename: string, content: string) {
  const normalized = content.replace(/\r\n/g, '\n');
  const blob = new Blob([normalized], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  ariaLabel?: string;
}

export function CopyButton({
  text,
  label = '复制',
  copiedLabel = '已复制',
  className = '',
  ariaLabel,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={ariaLabel ?? label}
      className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pg-text)] transition-colors hover:border-[var(--pg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pg-accent)] ${className}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[var(--pg-secure)]" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

interface DownloadButtonProps {
  filename: string;
  content: string;
  label?: string;
  className?: string;
}

export function DownloadButton({
  filename,
  content,
  label = '下载 (LF)',
  className = '',
}: DownloadButtonProps) {
  return (
    <button
      type="button"
      onClick={() => downloadTextFileLf(filename, content)}
      className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[var(--pg-accent)] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[var(--pg-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pg-accent)] ${className}`}
    >
      <Download className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  );
}
