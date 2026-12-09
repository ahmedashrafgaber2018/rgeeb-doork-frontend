import { PublicPagerError } from "@/services/publicPagerService";

export interface JoinBody {
  queue_id: number;
  name?: string;
  phone?: string;
  plate?: string;
  reason?: string;
  id_last4?: string;
  consent?: boolean;
  remote?: boolean;
}

export function deviceId(): string {
  try {
    const k = "doork:device";
    let v = localStorage.getItem(k);
    if (!v) {
      v =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `dev-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return "no-storage";
  }
}

export async function joinQueue(
  token: string,
  body: JoinBody,
  customDeviceId?: string,
): Promise<{ code: string; order_no?: string }> {
  const res = await fetch(`/api/p/${token}/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Doork-Device": customDeviceId ?? deviceId(),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 409 && json.code === "doork_already_in_queue") {
    return { code: json.data.code, order_no: json.data?.order_no };
  }
  if (!res.ok) {
    const code =
      json.code ||
      (res.status === 402 ? "doork_limit_reached" : json.error || json.message || `http_${res.status}`);
    throw new PublicPagerError(code, json.message || code, res.status);
  }
  return json.data ?? json;
}
