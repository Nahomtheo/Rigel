import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { resend } from "@/lib/resend";

const TEN_MINUTES_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim().slice(0, 40) : "";
    const brandName =
      typeof body?.brandName === "string" ? body.brandName.trim().slice(0, 60) : "";
    const showPhoneToNonPremium =
      typeof body?.showPhoneToNonPremium === "boolean"
        ? body.showPhoneToNonPremium
        : true;

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, error: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      const isUnverified =
        !existingUser.isVerified ||
        existingUser.emailVerification?.verified === false;
      const deadline =
        existingUser.verificationExpiresAt ||
        existingUser.emailVerification?.expiresAt;

      if (isUnverified && (!deadline || new Date(deadline) <= new Date())) {
        await User.deleteOne({ _id: existingUser._id });
      } else {
        return NextResponse.json(
          { success: false, error: "User already exists with this email" },
          { status: 400 }
        );
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const verifyToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(verifyToken).digest("hex");
    const expiresAt = new Date(Date.now() + TEN_MINUTES_MS);

    const user = await User.create({
      name: name.slice(0, 80),
      brandName,
      email,
      phone,
      password: hashedPassword,
      showPhoneToNonPremium,
      isPremium: false,
      isVerified: false,
      verificationExpiresAt: expiresAt,
      emailVerification: {
        tokenHash,
        expiresAt,
        verified: false,
      },
    });

    const appOrigin = (
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      request.nextUrl.origin
    ).replace(/\/$/, "");
    const verifyUrl = `${appOrigin}/verification/${user._id}?token=${verifyToken}`;

    const emailResult = await resend.emails.send({
      from: "onboarding@resend.dev",
      to: [email],
      subject: "Verify your Rigel Market email",
      html: `
        <p>Welcome to Rigel Market, ${user.name}!</p>
        <p>Click the link below to verify your email address and activate your account:</p>
        <p><a href="${verifyUrl}">Verify your email</a></p>
        <p>This link expires in 10 minutes. If you do not verify within 10 minutes, your email registration will be automatically removed.</p>
      `,
    });

    if (emailResult.error) {
      await User.deleteOne({ _id: user._id });
      return NextResponse.json(
        { success: false, error: "Could not send verification email. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
        },
      },
    });
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create account" },
      { status: 500 }
    );
  }
}
