import crypto from "crypto";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { resend } from "@/lib/resend";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

const TEN_MINUTES_MS = 10 * 60 * 1000;

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { userid, otp, shouldResend } = body ?? {};

    if (typeof userid !== "string" || !mongoose.Types.ObjectId.isValid(userid)) {
      return NextResponse.json({ success: false, error: "Invalid user ID" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(userid);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Registration not found or expired. Please sign up again." },
        { status: 404 }
      );
    }

    if (user.isVerified) {
      return NextResponse.json({ success: true, message: "Account is already verified" });
    }

    // If the 10-minute verification window expired, delete the unverified registration
    if (user.verificationExpiresAt && new Date() > new Date(user.verificationExpiresAt)) {
      await User.deleteOne({ _id: user._id });
      return NextResponse.json(
        {
          success: false,
          expired: true,
          error: "Verification time (10 minutes) expired. Your email registration has been removed—please sign up again.",
        },
        { status: 410 }
      );
    }

    if (shouldResend === true) {
      const newOtp = crypto.randomInt(100000, 1000000).toString();
      const otpExpiresAt = new Date(
        Math.min(
          Date.now() + TEN_MINUTES_MS,
          user.verificationExpiresAt ? new Date(user.verificationExpiresAt).getTime() : Date.now() + TEN_MINUTES_MS
        )
      );
      user.otp = {
        code: newOtp,
        expiresAt: otpExpiresAt,
      };
      await user.save();

      await resend.emails.send({
        from: "onboarding@resend.dev",
        to: [user.email],
        subject: "Your Rigel Market verification code",
        html: `<p>Your verification code is: <strong>${newOtp}</strong></p><p>Please verify within your 10-minute registration window.</p>`,
      });

      return NextResponse.json({
        success: true,
        message: "Verification code resent. Please check your email.",
      });
    }

    if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ success: false, error: "Enter a valid 6-digit code" }, { status: 400 });
    }

    const storedCode = user.otp?.code;
    const expiresAt = user.otp?.expiresAt ? new Date(user.otp.expiresAt) : null;

    if (!storedCode || !expiresAt || new Date() > expiresAt) {
      return NextResponse.json({ success: false, error: "Invalid or expired OTP" }, { status: 400 });
    }

    const storedBuf = Buffer.from(storedCode);
    const inputBuf = Buffer.from(otp);
    if (storedBuf.length !== inputBuf.length || !crypto.timingSafeEqual(storedBuf, inputBuf)) {
      return NextResponse.json({ success: false, error: "Invalid OTP" }, { status: 400 });
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: { isVerified: true },
        $unset: { otp: 1, verificationExpiresAt: 1 },
      }
    );

    return NextResponse.json({
      success: true,
      message: "Email verified successfully! Redirecting to sign in...",
    });
  } catch (error) {
    console.error("Error verifying OTP:", error);
    return NextResponse.json({ success: false, error: "Failed to verify OTP" }, { status: 500 });
  }
}
