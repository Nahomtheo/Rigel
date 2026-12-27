import crypto from "crypto";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { resend } from "@/lib/resend";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { userid, otp, shouldResend } = body ?? {};

    if (typeof userid !== "string" || !mongoose.Types.ObjectId.isValid(userid)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(userid);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (user.isVerified) {
      return NextResponse.json({ message: "Account is already verified" });
    }

    if (shouldResend === true) {
      const newOtp = crypto.randomInt(100000, 1000000).toString();
      user.otp = {
        code: newOtp,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      };
      await user.save();

      await resend.emails.send({
        from: "onboarding@resend.dev",
        to: [user.email],
        subject: "Your OTP Code",
        html: `<p>Your OTP code is: <strong>${newOtp}</strong></p>`,
      });

      return NextResponse.json({ message: "OTP resent successfully" });
    }

    if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: "Invalid OTP" }, { status: 400 });
    }

    const storedCode = user.otp?.code;
    const expiresAt = user.otp?.expiresAt ? new Date(user.otp.expiresAt) : null;

    if (!storedCode || !expiresAt || new Date() > expiresAt) {
      return NextResponse.json({ error: "Invalid or expired OTP" }, { status: 400 });
    }

    const storedBuf = Buffer.from(storedCode);
    const inputBuf = Buffer.from(otp);
    if (storedBuf.length !== inputBuf.length || !crypto.timingSafeEqual(storedBuf, inputBuf)) {
      return NextResponse.json({ error: "Invalid OTP" }, { status: 400 });
    }

    user.isVerified = true;
    user.otp = undefined;
    await user.save();

    return NextResponse.json({ message: "OTP verified successfully" });
  } catch (error) {
    console.error("Error verifying OTP:", error);
    return NextResponse.json({ error: "Failed to verify OTP" }, { status: 500 });
  }
}
