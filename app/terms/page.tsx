import Link from "next/link";

export const metadata = {
  title: "Terms of Service | Rigel Market",
  description: "Rules for using Rigel Market, posting listings, and contacting buyers and sellers.",
};

export default function TermsPage() {
  return (
    <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-16 text-[var(--ink)]">
      <Link href="/" className="text-sm text-[var(--main)] hover:underline">← Back to Rigel Market</Link>
      <h1 className="mt-6 text-3xl sm:text-4xl font-bold">Terms of Service</h1>
      <p className="mt-2 text-sm text-[var(--soft)]">Last updated: December 28, 2026</p>
      <p className="mt-6 leading-7">These terms cover your use of Rigel Market. By using the marketplace, you agree to follow these rules and applicable laws. Rigel Market provides a place for users to publish listings and contact one another; buyers and sellers make and complete their own transactions.</p>

      <div className="mt-8 space-y-8 leading-7">
        <section>
          <h2 className="text-xl font-semibold">Accounts and seller checks</h2>
          <p className="mt-3">Keep your account information accurate, protect your sign-in details, and use only accounts you are authorized to operate. A verified seller badge means Rigel Market reviewed and approved the seller’s submitted national ID or passport. It confirms that a document was reviewed; it is not a guarantee of a person’s conduct, a listing’s accuracy, ownership, or transaction outcome.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Listings and pricing</h2>
          <p className="mt-3">You must have the right to offer each item or property. Describe its condition, location, availability, and price honestly, use images that represent the actual offering, and state whether a price is a sale price or a rental rate and its time period. Remove or update listings that are no longer available.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Fraud and prohibited activity</h2>
          <ul className="mt-3 list-disc pl-6 space-y-2">
            <li>No false identities, fake listings, forged documents, impersonation, misleading prices, bait-and-switch offers, payment scams, or attempts to obtain money or personal information through deception.</li>
            <li>No stolen, counterfeit, illegally obtained, restricted, or unlawful goods or services; no weapons or other items prohibited by applicable law.</li>
            <li>No harassment, threats, discriminatory abuse, spam, malware, unauthorized access, or interference with the marketplace or another user’s account.</li>
            <li>Do not post content that violates another person’s privacy, intellectual property, or other rights.</li>
          </ul>
          <p className="mt-3">We may remove content, restrict accounts, or preserve information when we reasonably believe these terms or the law have been violated. You can report suspected fraud through <a className="text-[var(--main)] underline" href="mailto:nahomtheodros321@gmail.com">nahomtheodros321@gmail.com</a>.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Transactions and safety</h2>
          <p className="mt-3">Rigel Market does not own, inspect, or take custody of listed goods or properties and is not a party to agreements between users. Verify identity, ownership, condition, permissions, and rental or sale terms before paying or handing over an item. Agree on payment, delivery, deposits, and refunds directly with the other party, and use appropriate precautions when meeting.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Responsibility and service availability</h2>
          <p className="mt-3">Listings and user statements are provided by users. To the extent permitted by applicable law, Rigel Market is not responsible for user conduct, listing accuracy, the quality or legality of an offer, losses from a transaction, or temporary interruption or loss of service. Nothing in these terms excludes liability that cannot lawfully be excluded.</p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Changes and contact</h2>
          <p className="mt-3">We may update these terms as the service changes and will post the current version here. Continued use after an update means you accept the updated terms. For questions, contact <a className="text-[var(--main)] underline" href="mailto:nahomtheodros321@gmail.com">nahomtheodros321@gmail.com</a>. See our <Link className="text-[var(--main)] underline" href="/privacy">Privacy Policy</Link> for information about personal data.</p>
        </section>
      </div>
    </main>
  );
}
