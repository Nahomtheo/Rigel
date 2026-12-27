import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import AccountDeletionRequest from "@/models/AccountDeletionRequest";
import User from "@/models/User";
import { NextResponse } from "next/server";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ success: false, error: "Sign in to request account deletion" }, { status: 401 });
  }

  try {
    await connectDB();
    const user = await User.findOne({ email: session.user.email }).select("_id email");
    if (!user) return NextResponse.json({ success: false, error: "Account not found" }, { status: 404 });

    let request = await AccountDeletionRequest.findOne({ user: user._id, status: "pending" });
    if (!request) {
      try {
        request = await AccountDeletionRequest.create({ user: user._id, email: user.email });
      } catch (error) {
        if (!(error instanceof Error && "code" in error && error.code === 11000)) throw error;
        request = await AccountDeletionRequest.findOne({ user: user._id, status: "pending" });
      }
    }

    return NextResponse.json({ success: true, requestedAt: request?.requestedAt });
  } catch {
    return NextResponse.json({ success: false, error: "Could not submit deletion request" }, { status: 500 });
  }
}
