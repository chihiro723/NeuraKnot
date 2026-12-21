"use client";

import { X } from "lucide-react";
import { useVoiceCall } from "@/lib/contexts/VoiceCallContext";

export function VoiceCallErrorToast() {
  const { callError, clearCallError } = useVoiceCall();
  if (!callError) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-[100] max-w-md px-4 py-3 text-sm text-white -translate-x-1/2 bg-red-600 rounded-lg shadow-lg dark:bg-red-700">
      <div className="flex gap-3 items-start">
        <p className="flex-1">{callError}</p>
        <button
          type="button"
          onClick={clearCallError}
          className="p-1 rounded hover:bg-red-500/80"
          aria-label="閉じる"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}