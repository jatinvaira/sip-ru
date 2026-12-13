import { ArrowUpRight } from 'lucide-react';

const REPO_URL = 'https://github.com/jatinvaira/sip-ru';

export function Footer() {
  return (
    <footer className="border-t border-stone-200 bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-10 border-b border-stone-200 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <div className="flex items-center gap-2.5">
              <img src="/favicon.svg" alt="Family SIP" className="h-7 w-7" />
              <span className="text-base font-bold text-[#111318]">Family SIP</span>
            </div>
            <p className="mt-3 max-w-sm text-sm text-stone-600">
              Self-hosted household VoIP platform combining Dockerized Asterisk 20, a Rust
              control plane (calld), and a Flutter softphone with native Android Linphone.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#111318] hover:text-emerald-700"
              >
                github.com/jatinvaira/sip-ru
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://folio.vaira.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800"
              >
                folio.vaira.cc
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://www.linkedin.com/in/jatinvaira"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800"
              >
                LinkedIn
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div>
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-400">
              Documentation
            </div>
            <ul className="space-y-2 text-sm text-stone-600">
              <li>
                <a
                  href={`${REPO_URL}/blob/main/README.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#111318]"
                >
                  README &amp; Diagrams
                </a>
              </li>
              <li>
                <a
                  href={`${REPO_URL}/blob/main/docs/API.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#111318]"
                >
                  calld API Reference
                </a>
              </li>
              <li>
                <a
                  href={`${REPO_URL}/blob/main/docs/DUAL_PROFILE.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#111318]"
                >
                  Dual-Profile Guide
                </a>
              </li>
              <li>
                <a
                  href={`${REPO_URL}/blob/main/SECURITY.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#111318]"
                >
                  Security &amp; Threat Model
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-400">
              Platform
            </div>
            <ul className="space-y-2 text-sm text-stone-600">
              <li>
                <a href="#features" className="hover:text-[#111318]">
                  Capabilities &amp; Dialplan
                </a>
              </li>
              <li>
                <a href="#architecture" className="hover:text-[#111318]">
                  System Design
                </a>
              </li>
              <li>
                <a href="#diagrams" className="hover:text-[#111318]">
                  Topology &amp; Policy Matrix
                </a>
              </li>
              <li>
                <a href="#setup" className="hover:text-[#111318]">
                  Setup Guides
                </a>
              </li>
              <li>
                <a href="#download" className="hover:text-[#111318]">
                  Install &amp; Packages
                </a>
              </li>
              <li>
                <a
                  href={`${REPO_URL}/releases`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#111318]"
                >
                  GitHub Releases
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 text-xs text-stone-500 sm:flex-row">
          <span>Family SIP — MIT License · Native Linphone plugin retains upstream MIT license</span>
          <a
            href="https://folio.vaira.cc"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-stone-600 hover:text-emerald-700"
          >
            Built by Jatin Vaira · folio.vaira.cc
          </a>
        </div>
      </div>
    </footer>
  );
}
