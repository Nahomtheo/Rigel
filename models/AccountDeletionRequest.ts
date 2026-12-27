import mongoose from "mongoose";

const AccountDeletionRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true },
    status: { type: String, enum: ["pending", "completed"], default: "pending" },
    requestedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

AccountDeletionRequestSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

export default mongoose.models.AccountDeletionRequest ||
  mongoose.model("AccountDeletionRequest", AccountDeletionRequestSchema);
