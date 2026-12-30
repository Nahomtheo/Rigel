import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import AccountDeletionRequest from "@/models/AccountDeletionRequest";

export const dynamic = "force-dynamic";

type DeletionRequest = {
  _id: { toString(): string };
  email: string;
  requestedAt: Date;
  user?: { _id: { toString(): string }; name?: string; brandName?: string } | null;
};

export default async function AccountDeletionRequestsPage() {
  const session = await getServerSession(authOptions);
  if ((session?.user as { role?: string } | undefined)?.role !== "admin") redirect("/");

  await connectDB();
  const requests = await AccountDeletionRequest.find({ status: "pending" })
    .sort({ requestedAt: 1 })
    .limit(200)
    .populate("user", "name brandName")
    .lean<DeletionRequest[]>();

  return (
    <main className="min-h-screen bg-slate-100 px-4 pb-10 pt-[var(--page-top)] text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin" className="text-sm font-medium text-slate-500 hover:text-slate-950">Back to admin</Link>
        <h1 className="mt-3 text-3xl font-bold">Account deletion requests</h1>
        <p className="mt-2 text-slate-600">Review these requests and complete account and related data removal within the published timeframe.</p>
        <div className="mt-6 space-y-3">
          {requests.map((request) => (
            <article key={request._id.toString()} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="font-semibold">{request.user?.brandName || request.user?.name || "Account no longer found"}</p>
              <p className="text-sm text-slate-600">{request.email}</p>
              <p className="mt-2 text-xs text-slate-500">Requested {new Date(request.requestedAt).toLocaleString()}</p>
              {request.user && <Link href={`/admin/manageUsers/${request.user._id.toString()}`} className="mt-3 inline-block text-sm font-semibold text-blue-700 underline">Open user record</Link>}
            </article>
          ))}
          {requests.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-600">No pending requests.</p>}
        </div>
      </div>
    </main>
  );
}
