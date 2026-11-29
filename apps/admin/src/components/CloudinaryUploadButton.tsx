"use client";

import { useCallback, useEffect, useState } from "react";
import { CldUploadWidget } from "next-cloudinary";
import { fetchUploadSignature } from "@/lib/cloudinary";
import type { CloudinarySignature } from "@/lib/types";
import { Button } from "@/components/ui/button";

interface UploadWidgetInfo {
  secure_url?: string;
  public_id?: string;
}

interface UploadWidgetResult {
  event?: string;
  info?: UploadWidgetInfo | string;
}

export interface CloudinaryUploadButtonProps {
  folder: string;
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  /** Called once per successfully uploaded file with its secure URL and public ID. */
  onUploaded: (secureUrl: string, publicId?: string) => void;
}

/**
 * Signed Cloudinary upload button (next-cloudinary's supported flow).
 *
 * 1. The signature endpoint is fetched first (GET /api/media/sign) to obtain
 *    the Cloudinary cloud name and public API key from the API — the secret
 *    never reaches the browser.
 * 2. The widget is given that endpoint as `signatureEndpoint`: when the user
 *    picks a file, the widget POSTs its params to sign to the endpoint and
 *    uploads directly to Cloudinary with the returned signature.
 *
 * Known API-contract caveat: the widget sends its own `paramsToSign`
 * (including its timestamp) and the API signs with server time, so the two
 * timestamps must fall in the same second — true in the overwhelmingly
 * common case, since the signature request follows the widget's timestamp
 * immediately. If Cloudinary ever rejects a signature, retrying the upload
 * fixes it; the API could remove the race entirely by accepting a
 * `timestamp` in its sign body.
 */
export function CloudinaryUploadButton({
  folder,
  label,
  multiple = false,
  disabled = false,
  onUploaded,
}: CloudinaryUploadButtonProps) {
  const [signature, setSignature] = useState<CloudinarySignature | null>(null);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const [loadingSignature, setLoadingSignature] = useState(true);

  const loadSignature = useCallback(async () => {
    setLoadingSignature(true);
    setSignatureError(null);
    try {
      setSignature(await fetchUploadSignature(folder));
    } catch {
      setSignatureError("Could not prepare the upload. Try again.");
    } finally {
      setLoadingSignature(false);
    }
  }, [folder]);

  useEffect(() => {
    void loadSignature();
  }, [loadSignature]);

  function handleSuccess(result: UploadWidgetResult) {
    if (result.event !== "success") return;
    const info = result.info;
    if (info && typeof info === "object" && info.secure_url) {
      onUploaded(info.secure_url, info.public_id);
    }
  }

  if (loadingSignature) {
    return (
      <Button type="button" variant="outline" disabled>
        Preparing upload…
      </Button>
    );
  }

  if (!signature) {
    return (
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={() => void loadSignature()}>
          Retry upload setup
        </Button>
        {signatureError ? <p className="text-xs text-destructive">{signatureError}</p> : null}
      </div>
    );
  }

  return (
    <CldUploadWidget
      config={{
        cloud: {
          cloudName: signature.cloudName,
          apiKey: signature.apiKey,
        },
      }}
      signatureEndpoint={`/api/media/sign?folder=${encodeURIComponent(signature.folder ?? folder)}`}
      options={{
        folder: signature.folder ?? folder,
        multiple,
        resourceType: "image",
      }}
      onSuccess={(result) => handleSuccess(result as UploadWidgetResult)}
    >
      {({ open }) => (
        <Button type="button" variant="outline" disabled={disabled} onClick={() => open()}>
          {label}
        </Button>
      )}
    </CldUploadWidget>
  );
}
