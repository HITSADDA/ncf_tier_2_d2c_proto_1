import { auth } from "@/auth";
import { signCloudinaryUpload } from "@/lib/api";

/**
 * /api/media/sign — issues Cloudinary upload signatures for the signed-in admin.
 * The request is proxied to the API with the admin's session token, so the
 * Cloudinary API secret never leaves the server.
 *
 * GET  ?folder=...        -> the full signature object (used to configure the
 *                            upload widget: cloud name + public API key).
 * POST { paramsToSign }   -> `{ signature }` only. This is what next-cloudinary
 *                            calls: the widget POSTs the params it wants signed
 *                            and uses the returned signature for the upload.
 */
export async function GET(request: Request): Promise<Response> {
  const session = await auth();
  if (!session?.apiAccessToken) {
    return Response.json({ error: "Unauthenticated." }, { status: 401 });
  }

  const folder = new URL(request.url).searchParams.get("folder") ?? "ncf/products";
  try {
    const signature = await signCloudinaryUpload(folder);
    return Response.json(signature);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sign upload.";
    return Response.json({ error: message }, { status: 502 });
  }
}

export async function POST(request: Request): Promise<Response> {
  const session = await auth();
  if (!session?.apiAccessToken) {
    return Response.json({ error: "Unauthenticated." }, { status: 401 });
  }

  const url = new URL(request.url);
  let paramsToSign: { folder?: unknown } = {};
  try {
    const body: unknown = await request.json();
    if (body !== null && typeof body === "object" && "paramsToSign" in body) {
      const params = (body as { paramsToSign?: unknown }).paramsToSign;
      if (params !== null && typeof params === "object") {
        paramsToSign = params as { folder?: unknown };
      }
    }
  } catch {
    // No JSON body — fall back to the folder query param.
  }
  const folder =
    typeof paramsToSign.folder === "string"
      ? paramsToSign.folder
      : (url.searchParams.get("folder") ?? "ncf/products");

  try {
    const signature = await signCloudinaryUpload(folder);
    return Response.json({ signature: signature.signature });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sign upload.";
    return Response.json({ error: message }, { status: 502 });
  }
}
