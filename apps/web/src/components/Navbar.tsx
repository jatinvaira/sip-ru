import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useState } from 'react';

const GITHUB_URL = 'https://github.com/jatinvaira/sip-ru';

interface NavbarProps {
  onNavigate: (selector: string) => void;
}

const LINKS = [
  { href: '#features', label: 'Capabilities' },
  { href: '#architecture', label: 'Architecture' },
  { href: '#diagrams', label: 'Policy Matrix' },
  { href: '#setup', label: 'Setup Guide' },
  { href: '#download', label: 'Install' },
];

export function Navbar({ onNavigate }: NavbarProps) {
  const [open, setOpen] = useState(false);

  const handleNav = (href: string) => {
    setOpen(false);
    onNavigate(href);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200/90 bg-[#faf9f6]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={() => handleNav('#top')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <img
            src="/favicon.svg"
            alt="Family SIP"
            className="h-8 w-8 rounded-lg border border-stone-300/70 shadow-xs"
          />
          <span className="text-base font-bold tracking-tight text-[#111318]">
            Family SIP
          </span>
          <span className="hidden rounded-md border border-stone-300 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-stone-600 sm:inline-block">
            Public · MIT
          </span>
        </button>

        <nav className="hidden items-center gap-6 text-sm font-medium text-stone-600 md:flex">
          {LINKS.map((link) => (
            <button
              key={link.href}
              type="button"
              onClick={() => handleNav(link.href)}
              className="transition hover:text-[#111318] cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-[#111318] sm:inline-flex"
          >
            GitHub <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => handleNav('#setup')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600 sm:px-4 cursor-pointer"
          >
            Get Started
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white p-1.5 text-stone-700 md:hidden cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-stone-200 bg-[#faf9f6] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1.5 text-sm font-medium text-stone-700">
            {LINKS.map((link) => (
              <button
                key={link.href}
                type="button"
                onClick={() => handleNav(link.href)}
                className="rounded-md px-2 py-1.5 text-left hover:bg-stone-100 cursor-pointer"
              >
                {link.label}
              </button>
            ))}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-emerald-700 hover:bg-stone-100"
            >
              GitHub <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
