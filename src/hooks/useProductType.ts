"use client";

/** Standalone Doork app is always Doork-only. */
export function useProductType() {
  return {
    isDoorkOnly: true,
    isVoiceOnly: false,
    isFull: false,
    product: "doork" as const,
  };
}
