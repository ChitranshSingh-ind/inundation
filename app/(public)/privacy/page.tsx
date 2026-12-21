import Link from "next/link";
import { Footer } from "@/components/Footer";

export const metadata = {
  title: "Privacy Policy — Inundation",
  description: "How Inundation handles student study data, Google sign-in, and uploaded papers.",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#F7F5F0]">
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 lg:px-8">
        <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
          LEGAL · PRIVACY POLICY
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#1A1A18] sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-3 font-mono text-xs text-[#5C5A54]">
          EFFECTIVE DATE: DECEMBER 21, 2026 · INUNDATION (COSMO HACKS 2026)
        </p>

        <div className="mt-10 space-y-8 border-t border-[#DCD8CF] pt-8 text-sm leading-relaxed text-[#1A1A18]">
          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              1. Information We Collect
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              When you sign in with Google or email and password, Inundation
              stores only the minimum account details needed to isolate your
              study workspace: your name, email address, and profile image URL
              (if provided by Google). We do not request sensitive personal
              identifiers, phone numbers, or payment information.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              2. Study Materials &amp; AI Processing
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              Photos of worksheets, notes, and handwritten answers you upload
              are sent strictly from our server to our AI provider (Mistral AI)
              to generate your revision priority list, practice questions, and
              grading feedback. Resulting study records and schedules are stored
              in our PostgreSQL database scoped exclusively to your authenticated
              user ID.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              3. Cookies &amp; Session Security
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              Inundation uses an encrypted, <code className="font-mono text-xs">HttpOnly</code>{" "}
              session cookie to keep you signed in across workspace routes
              (<code className="font-mono text-xs">/scan</code>,{" "}
              <code className="font-mono text-xs">/tests</code>,{" "}
              <code className="font-mono text-xs">/grade</code>, and{" "}
              <code className="font-mono text-xs">/schedule</code>). We do not use
              third-party advertising or tracking cookies.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              4. Data Sharing &amp; Contact
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              We never sell or rent student data. Data is shared only with our
              database host (Neon) and AI inference provider (Mistral AI) as
              required to operate the study tools. For questions or data
              deletion requests, contact{" "}
              <span className="font-mono text-xs text-[#1A1A18]">
                chitranshsingh4174@gmail.com
              </span>
              .
            </p>
          </section>
        </div>

        <div className="mt-12 border-t border-[#DCD8CF] pt-6">
          <Link
            href="/"
            className="font-mono text-xs text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
          >
            ← BACK TO HOME
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
