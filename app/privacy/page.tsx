import Link from "next/link";

export const metadata = {
  title: "Privacy Policy | Rigel Market",
  description: "How Rigel Market collects, uses, and protects account and marketplace information.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-16 text-[var(--ink)]">
      <Link href="/" className="text-sm text-[var(--main)] hover:underline">← Back to Rigel Market</Link>
      <h1 className="mt-6 text-3xl sm:text-4xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-[var(--soft)]">Last updated: December 23, 2026</p>
      <p className="mt-6 leading-7">
        Rigel Market helps people in Ethiopia discover and publish marketplace listings. This policy explains what information we use, why we use it, and how to request its deletion.
      </p>

      <div className="mt-8 space-y-8 leading-7">
        <section>
          <h2 className="text-xl font-semibold">Information we collect</h2>
          <ul className="mt-3 list-disc pl-6 space-y-2">
            <li>Account information such as your legal name, email address, optional phone number, brand or display name, and profile picture.</li>
            <li>Seller verification documents when you choose to submit them.</li>
            <li>Marketplace content you provide, including listing descriptions, photos, prices, location details, ratings, and messages.</li>
            <li>Basic account and service data needed to sign in, deliver features, prevent abuse, and keep listings available.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold">How information is used and shown</h2>
          <p className="mt-3">We use this information to run accounts, publish and search listings, support buyer and seller conversations, verify sellers, maintain safety, and respond to support requests. Public profiles and listing cards may show your chosen brand name and profile picture. Listings can show the location details you provide. Your phone number is shown according to your phone visibility setting and applicable premium features.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Service providers</h2>
          <p className="mt-3">We use MongoDB for account and marketplace records, Cloudflare R2 and Cloudinary for uploaded media, Resend for account emails, and Google Gemini for AI assistant responses. Information is shared with these providers only as needed to provide the feature you use. AI assistant messages may be sent to Google Gemini when you use that feature. Providers may process information on servers outside your country.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Retention and deletion</h2>
          <p className="mt-3">You can request deletion at any time from the app or at <Link className="text-[var(--main)] underline" href="/delete-account">rigelcars.com/delete-account</Link>. We verify the signed-in account, review the request, and remove the account and associated personal information from active systems within 30 days. Information may be retained where required by law or needed to resolve security, fraud, or legal issues. Backups and provider copies may take additional time to expire.</p>
          <p className="mt-3">You can also contact <a className="text-[var(--main)] underline" href="mailto:nahomtheodros321@gmail.com">nahomtheodros321@gmail.com</a> for privacy questions or deletion help.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Security and changes</h2>
          <p className="mt-3">We use access controls and safeguards intended to protect information. No online service can guarantee absolute security. We may update this policy as the service changes and will post the current version on this page.</p>
        </section>
      </div>
    </main>
  );
}
