import { readFileSync, existsSync } from "node:fs";
import mongoose from "mongoose";

const ENV_FILES = [".env.local", ".env"];

for (const file of ENV_FILES) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key]) continue;
    process.env[key] = rawValue.trim().replace(/^["'](.*)["']$/, "$1");
  }
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Add it to .env.local before running.");
  process.exit(1);
}

const User = mongoose.model(
  "UserEmailVerificationBackfill",
  new mongoose.Schema(
    {
      isVerified: Boolean,
      verificationExpiresAt: Date,
      emailVerification: {
        tokenHash: String,
        expiresAt: Date,
        verified: Boolean,
      },
    },
    { strict: false }
  ),
  "users"
);

try {
  await mongoose.connect(uri);

  const total = await User.countDocuments();
  const before = await User.countDocuments({
    "emailVerification.verified": { $ne: true },
  });

  await User.updateMany(
    { "emailVerification.verified": { $ne: true } },
    {
      $set: { isVerified: true, "emailVerification.verified": true },
      $unset: {
        "emailVerification.tokenHash": "",
        "emailVerification.expiresAt": "",
        verificationExpiresAt: "",
      },
    }
  );

  const after = await User.countDocuments({
    "emailVerification.verified": { $ne: true },
  });

  console.log(`Total users: ${total} (no users deleted)`);
  console.log(`Marked email-verified: ${before}`);
  console.log(`Users without emailVerification.verified: ${after}`);
} finally {
  await mongoose.disconnect();
}
