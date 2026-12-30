import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "./db";
import User from "../models/User";

type AuthUser = {
  id: string;
  email?: string | null;
  phone?: string;
  name?: string | null;
  role?: string;
};

export const authOptions: NextAuthOptions = {
  pages: {
    signIn: "/login",
    error: "/login",
  },

  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },

  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: {},
        phone: {},
        password: {},
      },

      async authorize(credentials) {
        const email =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";

        if (!email || !password) return null;

        await connectDB();

        const user = await User.findOne({ email });
        if (
          !user ||
          !user.password ||
          user.isBanned ||
          !user.isVerified ||
          !user.emailVerification?.verified
        ) {
          return null;
        }

        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) return null;

        return {
          id: user._id.toString(),
          email: user.email,
          phone: user.phone,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],

  callbacks: {
    async signIn({ user, account }) {
      await connectDB();

      if (account?.provider === "google") {
        if (!user.email) return false;
        const email = user.email.trim().toLowerCase();
        const existing = await User.findOne({ email });
        const authUser = user as unknown as AuthUser;

        if (!existing) {
          const newUser = await User.create({
            email,
            name: user.name,
            isVerified: true,
            emailVerification: { verified: true },
            role: "user",
          });
          authUser.id = newUser._id.toString();
          authUser.role = String(newUser.role ?? "user");
        } else {
          if (existing.isBanned) return false;
          if (!existing.isVerified || !existing.emailVerification?.verified) {
            existing.isVerified = true;
            existing.emailVerification = { verified: true };
            existing.otp = undefined;
            existing.verificationExpiresAt = undefined;
            await existing.save();
          }
          authUser.id = existing._id.toString();
          authUser.role = String(existing.role ?? "user");
        }
      }

      return true;
    },

    async jwt({ token, user }) {
      if (user) {
        const authUser = user as unknown as AuthUser;
        token.id = authUser.id;
        token.role = authUser.role;
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        const sessionUser = session.user as AuthUser;
        sessionUser.id = token.id as string;
        sessionUser.role = token.role as string | undefined;
      }
      return session;
    },
  },
};
