import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getUploadUrl } from "@/lib/uploadurl-r2";

type UploadFile = { name?: unknown; type?: unknown; size?: unknown };
const imageExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { files, folder } = await req.json();
    const uploadFolder = folder === "profiles" ? "profiles" : folder === "verification" ? "verification" : folder === "listings" ? "listings" : null;
    const maxBytes = uploadFolder === "profiles" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
    const maxFiles = uploadFolder === "profiles" ? 1 : uploadFolder === "listings" ? 8 : 4;
    if (!uploadFolder || !Array.isArray(files) || files.length < 1 || files.length > maxFiles || (uploadFolder === "profiles" && files.length !== 1)) {
      return NextResponse.json({ error: "Invalid upload request" }, { status: 400 });
    }

    const data = await Promise.all(files.map(async (file: UploadFile) => {
      if (typeof file.type !== "string" || !imageExtensions[file.type] || typeof file.size !== "number" || file.size < 1 || file.size > maxBytes) {
        throw new Error("Only supported images within the size limit can be uploaded");
      }
      const key = `${uploadFolder}/${crypto.randomUUID()}.${imageExtensions[file.type]}`;
      const UploadUrl = await getUploadUrl(key, file.type);
      return { UploadUrl, key };
    }));

    return NextResponse.json({ data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create upload URL" },
      { status: 400 }
    );
  }
}
