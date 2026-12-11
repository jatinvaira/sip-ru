import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CodeBlockProps {
  code: string;
  title?: string;
  language?: string;
}

export function CodeBlock({ code, title, language = 'bash' }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#05070b] overflow-hidden shadow-lg shadow-black/40">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
          <Terminal className="w-3.5 h-3.5 text-emerald-400" />
          <span>{title ?? language}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy command"
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-mono text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            {copied ? (
              <motion.span
                key="copied"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="inline-flex items-center gap-1 text-emerald-400"
              >
                <Check className="w-3.5 h-3.5" />
                Copied
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
      <pre className="p-3.5 text-xs sm:text-[13px] leading-relaxed text-slate-200 overflow-x-auto scrollbar-thin font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}
