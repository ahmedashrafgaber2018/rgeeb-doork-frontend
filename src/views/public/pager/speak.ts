import type { PublicCall } from "@/types/pager";

export function formatCallSpeech(call: PublicCall, lang: "ar" | "en"): string {
  const spaced = call.order_no.replace(/-/g, " ").split("").join(" ");
  return lang === "ar"
    ? `الرقم ${spaced}، ${call.counter_ar}`
    : `Number ${spaced}, ${call.counter_en}`;
}

export function speakCall(call: PublicCall, lang: "ar" | "en"): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !window.speechSynthesis) {
    return;
  }
  const text = formatCallSpeech(call, lang);
  const Utter =
    typeof SpeechSynthesisUtterance !== "undefined"
      ? SpeechSynthesisUtterance
      : (window as unknown as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance })
          .SpeechSynthesisUtterance;
  const u = Utter
    ? new Utter(text)
    : ({ text, lang: "", rate: 1 } as unknown as SpeechSynthesisUtterance);
  u.lang = lang === "ar" ? "ar-SA" : "en-US";
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
