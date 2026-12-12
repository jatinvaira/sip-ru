import {
  ArrowUpRight,
  Box,
  Check,
  Copy,
  Monitor,
  Package,
  Server,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';

const RELEASES_URL = 'https://github.com/jatinvaira/sip-ru/releases';

function CopyCommand({ cmd }: { cmd: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mt-4 flex min-w-0 items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 font-mono text-xs text-[#111318]">
      <span className="min-w-0 truncate">{cmd}</span>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded-md p-1 text-stone-500 transition hover:bg-stone-200 hover:text-[#111318] cursor-pointer"
        aria-label="Copy command"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}

export function DownloadSection() {
  return (
    <section id="download" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
          Install &amp; Packages
        </span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl">
          Install from your favorite package manager.
        </h2>
        <p className="mt-3 text-base text-stone-600">
          Automated release pipeline publishing across npm, PyPI, crates.io, GitHub
          Container Registry, and GitHub Releases (Linux, Windows &amp; Android APK).
        </p>
      </div>

      {/* Package Managers */}
      <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111318]">
              <Package className="h-4 w-4 text-rose-600" /> npm
            </span>
            <a
              href="https://www.npmjs.com/package/@jatinvaira/family-sip"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-stone-400 hover:text-emerald-700"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            Cross-platform CLI wrapper for calld on Linux &amp; Windows.
          </p>
          <CopyCommand cmd="npm i -g @jatinvaira/family-sip" />
        </div>

        <div className="min-w-0 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111318]">
              <Box className="h-4 w-4 text-blue-600" /> PyPI
            </span>
            <a
              href="https://pypi.org/project/family-sip-cli/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-stone-400 hover:text-emerald-700"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            Install calld launcher via pip, pipx, or uvx.
          </p>
          <CopyCommand cmd="pip install family-sip-cli" />
        </div>

        <div className="min-w-0 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111318]">
              <Terminal className="h-4 w-4 text-orange-600" /> crates.io
            </span>
            <a
              href="https://crates.io/crates/family-sip-calld"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-stone-400 hover:text-emerald-700"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            Compile native Rust calld binary directly from source.
          </p>
          <CopyCommand cmd="cargo install family-sip-calld" />
        </div>

        <div className="min-w-0 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#111318]">
              <Server className="h-4 w-4 text-emerald-600" /> GHCR Docker
            </span>
            <a
              href="https://github.com/jatinvaira/sip-ru/pkgs/container/family-sip-calld"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-stone-400 hover:text-emerald-700"
            >
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            Prebuilt Linux container image for calld control plane.
          </p>
          <CopyCommand cmd="docker pull ghcr.io/jatinvaira/family-sip-calld:latest" />
        </div>
      </div>

      {/* Release Artifacts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#111318]">Android Softphone</h3>
                <p className="text-xs text-stone-500">Linphone UDP/RTP APK</p>
              </div>
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 hover:underline"
            >
              Releases <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="text-sm text-stone-600">
            Download <code className="font-mono">family-sip-android.apk</code> from GitHub
            Releases or install over USB:
          </p>
          <CopyCommand cmd="./scripts/run-android.sh" />
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-white">
                <Terminal className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#111318]">Linux &amp; Windows Binary</h3>
                <p className="text-xs text-stone-500">Prebuilt Rust calld</p>
              </div>
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 hover:underline"
            >
              Releases <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="text-sm text-stone-600">
            Grab verified <code className="font-mono">calld</code> binaries with{' '}
            <code className="font-mono">SHA256SUMS</code> from Releases:
          </p>
          <CopyCommand cmd="make calld-build && make calld-run" />
        </div>

        <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-700">
                <Monitor className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#111318]">Full Asterisk + calld</h3>
                <p className="text-xs text-stone-500">Docker Compose Stack</p>
              </div>
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 hover:underline"
            >
              Tags <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="text-sm text-stone-600">
            Spin up the isolated Asterisk 20 PBX and control plane together:
          </p>
          <CopyCommand cmd="make pbx-seed && make pbx-up" />
        </div>
      </div>
    </section>
  );
}
