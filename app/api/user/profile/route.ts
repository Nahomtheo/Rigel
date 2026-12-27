import { connectDB } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import User from "@/models/User";

export async function PUT(req: Request) {
  await connectDB();
  
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.email) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { phone, showPhoneToNonPremium, verificationID, typeofDocument, brandName, profileImage } = await req.json();

  const updateData: Record<string, unknown> = {};
  
  if (phone !== undefined) {
    if (typeof phone !== "string" || phone.length > 40) {
      return Response.json({ error: "Invalid phone number" }, { status: 400 });
    }
    updateData.phone = phone;
  }
  
  if (showPhoneToNonPremium !== undefined) {
    if (typeof showPhoneToNonPremium !== "boolean") return Response.json({ error: "Invalid phone visibility" }, { status: 400 });
    updateData.showPhoneToNonPremium = showPhoneToNonPremium;
  }
  if (brandName !== undefined) {
    if (typeof brandName !== "string" || brandName.trim().length > 60) {
      return Response.json({ error: "Brand name must be 60 characters or fewer" }, { status: 400 });
    }
    updateData.brandName = brandName.trim();
  }
  if (profileImage !== undefined) {
    const publicUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.replace(/\/$/, "");
    if (typeof profileImage !== "string" || !publicUrl || !profileImage.startsWith(`${publicUrl}/profiles/`)) {
      return Response.json({ error: "Invalid profile picture" }, { status: 400 });
    }
    updateData.profileImage = profileImage;
  }
 if(verificationID !== undefined && typeofDocument !== undefined){
  const publicUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.replace(/\/$/, "");
  if (
    !verificationID ||
    typeof verificationID.url !== "string" ||
    typeof verificationID.publicId !== "string" ||
    typeof typeofDocument !== "string" ||
    typeofDocument.trim().length === 0 ||
    typeofDocument.length > 60 ||
    !publicUrl ||
    !verificationID.url.startsWith(`${publicUrl}/verification/`)
  ) {
    return Response.json({ error: "Invalid verification document" }, { status: 400 });
  }
  const verificationData = {
    verification: {
      document: {
        url: verificationID.url,
        publicId: verificationID.publicId.slice(0, 200),
      },
      idType: typeofDocument.trim(),
      status: "pending",
    },
  };
  Object.assign(updateData, verificationData);
 }


  const updatedUser = await User.findOneAndUpdate(
    { email: session.user.email },
    updateData,
    { returnDocument: "after", runValidators: true }
  );

  if (!updatedUser) {
    return Response.json(
      { error: "User not found" },
      { status: 404 }
    );
  }

  return Response.json({
    success: true,
    user: {
      phone: updatedUser.phone,
      showPhoneToNonPremium: updatedUser.showPhoneToNonPremium,
      brandName: updatedUser.brandName || "",
      profileImage: updatedUser.profileImage || "",
     
    },
  });
}

export async function GET(req: Request) {
  await connectDB();
  
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.email) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const user = await User.findOne({ email: session.user.email });

  if (!user) {
    return Response.json(
      { error: "User not found" },
      { status: 404 }
    );
  }

  return Response.json({
    success: true,
    user: {
      phone: user.phone,
      showPhoneToNonPremium: user.showPhoneToNonPremium,
      brandName: user.brandName || "",
      profileImage: user.profileImage || "",
    },
  });
}
