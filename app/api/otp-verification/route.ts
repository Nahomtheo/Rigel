import crypto from "crypto";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { resend } from "@/lib/resend";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

const TEN_MINUTES_MS = 10 * 60 * 1000;

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { userid, token, shouldResend } = body ?? {};

    if (typeof userid !== "string" || !mongoose.Types.ObjectId.isValid(userid)) {
      return NextResponse.json({ success: false, error: "Invalid user ID" }, { status: 400 });
    }

    await connectDB();

    const user = await User.findById(userid);
    if (!user) {
      return NextResponse.json(
        { success: false, expired: true, error: "Registration not found or expired. Please sign up again." },
        { status: 404 }
      );
    }

    if (user.isVerified && user.emailVerification?.verified) {
      return NextResponse.json({ success: true, message: "Email is already verified" });
    }

    const registrationDeadline =
      user.verificationExpiresAt || user.emailVerification?.expiresAt;

    if (registrationDeadline && new Date() > new Date(registrationDeadline)) {
      await User.deleteOne({ _id: user._id });
      return NextResponse.json(
        {
          success: false,
          expired: true,
          error: "Verification window (10 minutes) expired. Your email registration has been removed—please sign up again.",
        },
        { status: 410 }
      );
    }

    if (shouldResend === true) {
      const verifyToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(verifyToken).digest("hex");
      const expiresAt = new Date(
        Math.min(
          Date.now() + TEN_MINUTES_MS,
          user.verificationExpiresAt ? new Date(user.verificationExpiresAt).getTime() : Date.now() + TEN_MINUTES_MS
        )
      );

      user.emailVerification = {
        tokenHash,
        expiresAt,
        verified: false,
      };
      await user.save();

      const appOrigin = (
        process.env.NEXTAUTH_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        request.nextUrl.origin
      ).replace(/\/$/, "");
      const verifyUrl = `${appOrigin}/verification/${user._id}?token=${verifyToken}`;

      const emailResult = await resend.emails.send({
        from: "onboarding@resend.dev",
        to: [user.email],
        subject: "Verify your Rigel Market email",
        html: `
          <p>Click the link below to verify your email address:</p>
          <p><a href="${verifyUrl}">Verify your email</a></p>
          <p>Please verify within your 10-minute registration window.</p>
        `,
      });

      if (emailResult.error) {
        return NextResponse.json(
          { success: false, error: "Could not send verification email. Please try again." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Verification link resent. Please check your email.",
      });
    }

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return NextResponse.json({ success: false, error: "Invalid verification link" }, { status: 400 });
    }

    const storedHash = user.emailVerification?.tokenHash;
    const expiresAt = user.emailVerification?.expiresAt
      ? new Date(user.emailVerification.expiresAt)
      : null;

    if (!storedHash || !expiresAt || new Date() > expiresAt) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired verification link" },
        { status: 400 }
      );
    }

    const inputHash = crypto.createHash("sha256").update(token).digest("hex");
    const storedBuf = Buffer.from(storedHash);
    const inputBuf = Buffer.from(inputHash);
    if (storedBuf.length !== inputBuf.length || !crypto.timingSafeEqual(storedBuf, inputBuf)) {
      return NextResponse.json({ success: false, error: "Invalid verification link" }, { status: 400 });
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          isVerified: true,
          "emailVerification.verified": true,
        },
        $unset: {
          "emailVerification.tokenHash": 1,
          "emailVerification.expiresAt": 1,
          verificationExpiresAt: 1,
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: "Email verified successfully! Redirecting to sign in...",
    });
  } catch (error) {
    console.error("Error verifying email:", error);
    return NextResponse.json({ success: false, error: "Failed to verify email" }, { status: 500 });
  }
}
