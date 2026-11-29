import { v2 as cloudinary } from "cloudinary";
import { env } from "../env";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export interface SignedUpload {
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  folder?: string;
}

/**
 * Sign a direct browser-to-Cloudinary upload. The signature is
 * SHA-256 (api_sign_request) over timestamp (+ folder when given);
 * the secret never leaves the server.
 */
export function signUpload(folder?: string): SignedUpload {
  const timestamp = Math.round(Date.now() / 1000);
  const params: Record<string, string | number> = { timestamp };
  if (folder) params.folder = folder;
  const signature = cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET);
  return {
    signature,
    timestamp,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    ...(folder ? { folder } : {}),
  };
}

export async function destroyImage(publicId: string): Promise<void> {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId);
}

export { cloudinary };
export default { signUpload, destroyImage, cloudinary };
