"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Truck } from "lucide-react";
import { checkShipping, type ShippingCheckResult } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PostcodeCheckerProps {
  value?: string;
  onChange?: (postcode: string) => void;
  onResult?: (result: ShippingCheckResult | null) => void;
  /** When true, a live rate is fetched automatically once a 6-digit postcode is entered. */
  autoCheck?: boolean;
}

const POSTCODE_RE = /^[1-9]\d{5}$/;

export default function PostcodeChecker({
  value,
  onChange,
  onResult,
  autoCheck = false,
}: PostcodeCheckerProps) {
  const [internalPostcode, setInternalPostcode] = useState("");
  const [result, setResult] = useState<ShippingCheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const postcode = value ?? internalPostcode;
  const setPostcode = useCallback(
    (next: string) => {
      const cleaned = next.replace(/\D/g, "").slice(0, 6);
      if (onChange) onChange(cleaned);
      else setInternalPostcode(cleaned);
      if (cleaned.length !== 6) {
        setResult(null);
        setError(null);
        onResultRef.current?.(null);
      }
    },
    [onChange],
  );

  const runCheck = useCallback(async (code: string) => {
    if (!POSTCODE_RE.test(code)) {
      setError("Enter a valid 6-digit postcode");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const checked = await checkShipping(code);
      setResult(checked);
      onResultRef.current?.(checked);
      if (!checked.deliverable) {
        setError(checked.message ?? "Delivery is not available to this postcode");
      }
    } catch (err) {
      setResult(null);
      onResultRef.current?.(null);
      setError(err instanceof Error ? err.message : "Could not check delivery");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!autoCheck) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!POSTCODE_RE.test(postcode)) return;
    debounceRef.current = setTimeout(() => void runCheck(postcode), 500);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [autoCheck, postcode, runCheck]);

  return (
    <div className="space-y-2">
      <Label htmlFor="postcode-checker">Delivery postcode</Label>
      <div className="flex gap-2">
        <Input
          id="postcode-checker"
          inputMode="numeric"
          placeholder="e.g. 110001"
          value={postcode}
          onChange={(e) => setPostcode(e.target.value)}
          maxLength={6}
        />
        <Button
          type="button"
          variant="outline"
          disabled={loading || !POSTCODE_RE.test(postcode)}
          onClick={() => void runCheck(postcode)}
        >
          {loading ? "Checking…" : "Check"}
        </Button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && result.deliverable && (
        <p className="flex items-center gap-2 text-sm text-green-700">
          <Truck className="h-4 w-4" />
          Estimated delivery in {result.estimatedDays}{" "}
          {result.estimatedDays === 1 ? "day" : "days"} · Shipping{" "}
          {result.shippingFee === 0 ? "FREE" : formatINR(result.shippingFee)}
          {result.courier ? ` · via ${result.courier}` : ""}
        </p>
      )}
    </div>
  );
}
