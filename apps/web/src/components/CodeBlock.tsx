import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  title?: string;
}

export function CodeBlock({ code, title }: CodeBlockProps) {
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
    <div className="relative mt-3 overflow-hidden rounded-xl border border-stone-800 bg-[#111318] font-mono text-xs text-stone-200 shadow-xs">
      {title && (
        <div className="flex items-center justify-between border-b border-stone-800 bg-[#181b22] px-4 py-2 text-[11px] text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            {title}
          </span>
        </div>
      )}
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy snippet"
        className={`absolute right-3 rounded-md border border-stone-700 bg-stone-900 p-1.5 text-stone-400 transition hover:text-white cursor-pointer ${
          title ? 'top-1.5' : 'top-3'
        }`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
      <pre className="overflow-x-auto p-4 pr-10 leading-relaxed scrollbar-thin">
        <code>{code}</code>
      </pre>
    </div>
  );
}
