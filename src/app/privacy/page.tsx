import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, ShieldCheckIcon, LockIcon } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — Tapy",
  description: "Privacy Policy and data protection declaration for Tapy.",
};

const SECTIONS = [
  { id: "overview", title: "1. Privacy Overview & Local-First Principle" },
  { id: "data-we-do-not-collect", title: "2. Data We Do NOT Collect" },
  { id: "data-we-collect", title: "3. Technical Data & Currency APIs" },
  { id: "storage", title: "4. Local Storage & Device Persistence" },
  { id: "gdpr", title: "5. Your Rights Under GDPR / DSGVO" },
  { id: "ccpa", title: "6. California Privacy Rights (CCPA/CPRA)" },
  { id: "third-party", title: "7. Third-Party Subprocessors" },
  { id: "children", title: "8. Children's Privacy" },
  { id: "updates", title: "9. Policy Updates" },
  { id: "contact", title: "10. Contact Information" },
];

export default function PrivacyPolicyPage() {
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
              href="/terms"
              className="text-muted-foreground dark:text-[#8A8F98] hover:text-black dark:hover:text-white transition-colors"
            >
              Terms of Service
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
            <LockIcon className="size-3.5 text-[#27C93F]" />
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
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#27C93F]/10 text-[#27C93F] mb-3">
              <ShieldCheckIcon className="size-3.5" />
              <span>Privacy-First Architecture</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-foreground dark:text-white">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-muted-foreground dark:text-[#8A8F98]">
              How Tapy protects your privacy with strict local-first data isolation.
            </p>
          </div>

          <section id="overview" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              1. Privacy Overview &amp; Local-First Principle
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              At Tapy, we believe the best privacy guarantee is not collecting your personal information in the first place. Tapy is engineered from the ground up as a <strong>local-first application</strong>. Your mathematical notes, financial figures, budget plans, and variable declarations remain stored exclusively on your own machine.
            </p>
          </section>

          <section id="data-we-do-not-collect" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              2. Data We Do NOT Collect
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Unlike cloud-hosted document platforms, Tapy does not transmit or store your work:
            </p>
            <ul className="list-disc list-inside text-sm space-y-1.5 text-foreground/80 dark:text-white/80 ps-2">
              <li><strong>Zero Content Telemetry:</strong> We do not track, read, or upload what you type into the editor.</li>
              <li><strong>No Third-Party Ad Trackers:</strong> We do not install marketing cookies, Facebook Pixels, or cross-site tracking scripts.</li>
              <li><strong>No Data Brokering:</strong> We never sell, rent, or trade your data to third parties.</li>
            </ul>
          </section>

          <section id="data-we-collect" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              3. Technical Data &amp; Currency Exchange APIs
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              To operate the service smoothly, minimal technical requests occur:
            </p>
            <ul className="list-disc list-inside text-sm space-y-1.5 text-foreground/80 dark:text-white/80 ps-2">
              <li><strong>Currency Rate Fetching:</strong> When currency conversion is used, exchange rates are fetched from our secure proxy endpoint (<code className="text-ui bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded">/api/rates</code>). This request sends no document content—only standard HTTP headers necessary for the network handshake.</li>
              <li><strong>Server Logs:</strong> Standard web server connection logs (IP addresses, user-agent) may be recorded temporarily by our global CDN (Cloudflare) to prevent DDoS attacks and ensure network stability.</li>
            </ul>
          </section>

          <section id="storage" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              4. Local Storage &amp; Device Persistence
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Your sheets and preferences are stored using sandboxed browser storage technologies (<code className="text-ui bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded">localStorage</code> and IndexedDB) on the web, or within macOS Application Support on the desktop app. You can clear this data at any time via your browser settings or application menu.
            </p>
          </section>

          <section id="gdpr" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              5. Your Rights Under GDPR / DSGVO
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              For users in the European Union (EU) and European Economic Area (EEA), you enjoy comprehensive data rights under Regulation (EU) 2016/679 (GDPR):
            </p>
            <ul className="list-disc list-inside text-sm space-y-1.5 text-foreground/80 dark:text-white/80 ps-2">
              <li><strong>Right of Access &amp; Portability:</strong> All your data is already on your local drive and can be exported at any time via the Export menu (.txt, .md, JSON).</li>
              <li><strong>Right to Erasure (Right to be Forgotten):</strong> Deleting sheets in Tapy or resetting local state completely erases the data from your hardware.</li>
              <li><strong>No Profiling:</strong> We engage in zero automated decision-making or behavioral profiling.</li>
            </ul>
          </section>

          <section id="ccpa" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              6. California Privacy Rights (CCPA / CPRA)
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Under the California Consumer Privacy Act (CCPA) and California Privacy Rights Act (CPRA), California residents have specific rights regarding personal information. We certify that Tapy does not sell or share personal information for cross-context behavioral advertising.
            </p>
          </section>

          <section id="third-party" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              7. Third-Party Subprocessors
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              We employ select infrastructure partners who comply with strict data protection agreements:
            </p>
            <ul className="list-disc list-inside text-sm space-y-1.5 text-foreground/80 dark:text-white/80 ps-2">
              <li><strong>Cloudflare Inc.:</strong> Global CDN, edge delivery, and DNS security.</li>
              <li><strong>Supabase Inc. (Optional):</strong> Optional authenticated cloud backup sync if explicitly enabled by the user.</li>
            </ul>
          </section>

          <section id="children" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              8. Children&apos;s Privacy
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              Tapy does not knowingly collect or solicit personal information from children under the age of 13 (or under 16 in the EEA). If you believe a child has provided us with personal data, please contact us immediately.
            </p>
          </section>

          <section id="updates" className="space-y-3 scroll-mt-24">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              9. Policy Updates
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              We may update this Privacy Policy from time to time. The latest revision will always be accessible at gettapy.com/privacy with the updated date at the top.
            </p>
          </section>

          <section id="contact" className="space-y-3 scroll-mt-24 border-t border-black/[0.06] dark:border-white/[0.08] pt-8">
            <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white">
              10. Contact Information
            </h2>
            <p className="text-sm leading-relaxed text-foreground/80 dark:text-white/80">
              For any questions, data privacy inquiries, or regulatory notices, please contact us at <a href="mailto:privacy@gettapy.com" className="text-[#5E6AD2] underline">privacy@gettapy.com</a> or visit <a href="https://gettapy.com" className="text-[#5E6AD2] underline">gettapy.com</a>.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
