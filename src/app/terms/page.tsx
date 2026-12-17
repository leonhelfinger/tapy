import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, ShieldCheckIcon, ScaleIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service — Tapy",
  description: "Terms and conditions for using Tapy on web and macOS desktop.",
};

const SECTIONS = [
  { id: "acceptance", title: "1. Acceptance of Terms" },
  { id: "scope", title: "2. Scope of Service" },
  { id: "local-first", title: "3. Local-First Data & Ownership" },
  { id: "currency-disclaimer", title: "4. Currency Rates Disclaimer" },
  { id: "acceptable-use", title: "5. Acceptable Use" },
  { id: "intellectual-property", title: "6. Intellectual Property" },
  { id: "third-party", title: "7. Third-Party Services" },
  { id: "liability", title: "8. Limitation of Liability" },
  { id: "warranty", title: "9. Warranty Disclaimer" },
  { id: "termination", title: "10. Termination" },
  { id: "governing-law", title: "11. Governing Law & Dispute Resolution" },
  { id: "contact", title: "12. Contact & Legal Notices" },
];

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#ECECF0] dark:bg-[#08090A] text-foreground selection:bg-primary/20 selection:text-foreground">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#ECECF0]/80 dark:bg-[#08090A]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight hover:opacity-80 transition-opacity"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/tapy-wordmark-black.png"
              alt="Tapy"
              className="h-5 w-auto dark:hidden"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/tapy-wordmark-white.png"
              alt="Tapy"
              className="hidden h-5 w-auto dark:block"
            />
          </Link>

          <div className="flex items-center gap-4 text-ui font-medium">
            <Link
              href="/privacy"
              className="text-muted-foreground dark:text-[#8A8F98] hover:text-black dark:hover:text-white transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5E6AD2] hover:bg-[#707EE8] text-white shadow-[0_0_12px_rgba(94,106,210,0.3)] transition-colors"
            >
              <ArrowLeftIcon className="size-3.5" />
              <span>Open Tapy App</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="max-w-6xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-12 items-start">
        {/* Sticky Sidebar Navigation */}
        <aside className="hidden lg:block sticky top-24 space-y-3">
          <div className="flex items-center gap-2 text-ui font-semibold uppercase tracking-wider text-muted-foreground dark:text-[#8A8F98] mb-4">
            <ScaleIcon className="size-3.5 text-[#5E6AD2]" />
            <span>Table of Contents</span>
          </div>
          <nav className="space-y-1">
            {SECTIONS.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="block text-ui py-1.5 px-2.5 rounded-md text-muted-foreground dark:text-[#8A8F98] hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.04] transition-colors"
              >
                {section.title}
              </a>
            ))}
          </nav>
        </aside>

        {/* Legal Text Document */}
        <main className="space-y-10 rounded-lg bg-white dark:bg-[#121316] border border-black/[0.06] dark:border-white/[0.08] p-8 lg:p-12 shadow-[0_4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
          <div className="border-b border-black/[0.06] dark:border-white/[0.08] pb-8">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#5E6AD2]/10 text-[#5E6AD2] mb-3">
              <ShieldCheckIcon className="size-3.5" />
              <span>Effective Date: November 2026</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-foreground dark:text-white">
              Terms of Service
            </h1>
            <p className="mt-2 text-sm text-muted-foreground dark:text-[#8A8F98]">
              These Terms govern your access to and use of Tapy across web and macOS desktop.
            </p>
          </div>

          <section id="acceptance" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              1. Acceptance of Terms
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              By accessing, downloading, installing, or using Tapy (the &quot;Service&quot;), including our web application at gettapy.com and our native desktop application for macOS, you agree to be bound by these Terms of Service (&quot;Terms&quot;). If you do not agree to these Terms, please do not use or access the Service.
            </p>
          </section>

          <section id="scope" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              2. Scope of Service
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Tapy is an ultra-crafted, distraction-free notepad calculator designed for seamless text and mathematical evaluation. The Service is provided in two primary form factors:
            </p>
            <ul className="list-disc list-inside text-sm space-y-1.5 text-foreground/80 dark:text-white/80 ps-2">
              <li><strong>Tapy Web:</strong> Accessible in modern web browsers via gettapy.com.</li>
              <li><strong>Tapy for macOS:</strong> A native universal binary application distributed as a DMG package.</li>
            </ul>
          </section>

          <section id="local-first" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              3. Local-First Data Architecture &amp; Ownership
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Tapy is built with a strict local-first philosophy. Your calculations, notepad sheets, variable assignments, and personalized preferences reside exclusively on your local device (in your browser&apos;s localStorage/IndexedDB or your macOS local application support directory).
            </p>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              We do not store, view, monetize, or harvest your calculation contents. You retain complete ownership and responsibility for your sheets and data backups.
            </p>
          </section>

          <section id="currency-disclaimer" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              4. Currency Rates &amp; Financial Information Disclaimer
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Tapy provides real-time and cached foreign exchange rates for convenience and natural language conversion (e.g., &quot;500 USD in EUR&quot;). These rates are obtained from third-party financial data APIs and are provided strictly for informational and general reference purposes only.
            </p>
            <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 text-ui text-amber-800 dark:text-amber-200 space-y-1">
              <strong>Notice:</strong> Tapy does not offer financial, investment, banking, tax, or trading advice. Exchange rates may fluctuate or experience latency. Always verify critical currency transactions with licensed banking institutions.
            </div>
          </section>

          <section id="acceptable-use" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              5. Acceptable Use
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              You agree to use Tapy in compliance with all applicable local, national, and international laws. You agree not to attempt to reverse engineer, disrupt, tamper with our distribution endpoints, or misuse our currency rate APIs beyond normal human-interactive thresholds.
            </p>
          </section>

          <section id="intellectual-property" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              6. Intellectual Property
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              The Tapy software, user interface design, logos, brand trademarks, and documentation are the exclusive property of Tapy. We grant you a revocable, non-exclusive, non-transferable personal license to install and run the application.
            </p>
          </section>

          <section id="third-party" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              7. Third-Party Services
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              The Service utilizes third-party infrastructure, including Cloudflare Pages and third-party rate aggregators. Use of these external integrations is subject to their respective terms.
            </p>
          </section>

          <section id="liability" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              8. Limitation of Liability
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              To the maximum extent permitted by applicable law, in no event shall Tapy, its authors, or contributors be liable for any indirect, special, incidental, consequential, or punitive damages, or any loss of profits, calculations, or data arising out of the use or inability to use the Service.
            </p>
          </section>

          <section id="warranty" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              9. Warranty Disclaimer
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              The Service is provided &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; without warranty of any kind, either express or implied, including but not limited to the implied warranties of merchantability, fitness for a particular purpose, and non-infringement.
            </p>
          </section>

          <section id="termination" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              10. Termination &amp; Modification
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              We reserve the right to revise or modify these Terms at any time. Changes will be posted to gettapy.com/terms with an updated effective date.
            </p>
          </section>

          <section id="governing-law" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              11. Governing Law &amp; Dispute Resolution
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              These Terms shall be governed by and construed in accordance with applicable laws, without regard to its conflict of law provisions.
            </p>
          </section>

          <section id="contact" className="space-y-3 scroll-mt-24 border-t border-black/[0.06] dark:border-white/[0.08] pt-8">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              12. Contact &amp; Legal Notices
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              If you have any questions or legal inquiries regarding these Terms of Service, please reach out via our official website at <a href="https://gettapy.com" className="text-[#5E6AD2] underline">gettapy.com</a> or email <a href="mailto:support@gettapy.com" className="text-[#5E6AD2] underline">support@gettapy.com</a>.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
