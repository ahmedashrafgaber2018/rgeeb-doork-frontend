/**
 * Doork API endpoints matching `docs/DOORK_BACKEND_CONTRACT.md` (§5 & §7).
 *
 * - Console routes hit `${env.doorkApiUrl}/api/customer/pager/*` with `Authorization: Bearer <token>`.
 * - Public routes hit same-origin `/api/p/*` and `/api/t/*` (proxied by next.config.mjs rewrites, §2.2).
 * - `/api/display` and `/api/board` are NOT mounted on Doork (§1.2, §2.2); TV board uses `/api/p/{token}/board`.
 */
export const doorkEndpoints = {
  health: "/health",
  console: {
    branches: "/api/customer/pager/branches",
    branchSettings: (branchId: number) => `/api/customer/pager/branches/${branchId}/settings`,
    regenerateToken: (branchId: number) => `/api/customer/pager/branches/${branchId}/settings/regenerate-token`,
    tickets: (branchId: number) => `/api/customer/pager/branches/${branchId}/tickets`,
    bulkStatus: (branchId: number) => `/api/customer/pager/branches/${branchId}/tickets/bulk-status`,
    ticket: (ticketId: number) => `/api/customer/pager/tickets/${ticketId}`,
    adoptTicket: (ticketId: number) => `/api/customer/pager/tickets/${ticketId}/adopt`,
    startTicket: (ticketId: number) => `/api/customer/pager/tickets/${ticketId}/start`,
    finishTicket: (ticketId: number) => `/api/customer/pager/tickets/${ticketId}/finish`,
    transferTicket: (ticketId: number) => `/api/customer/pager/tickets/${ticketId}/transfer`,
    report: (branchId: number) => `/api/customer/pager/branches/${branchId}/report`,
    qrPng: (branchId: number, size = 600) => `/api/customer/pager/branches/${branchId}/qr.png?size=${size}`,
    queues: (branchId: number) => `/api/customer/pager/branches/${branchId}/queues`,
    queue: (queueId: number) => `/api/customer/pager/queues/${queueId}`,
    counters: (branchId: number) => `/api/customer/pager/branches/${branchId}/counters`,
    counter: (counterId: number) => `/api/customer/pager/counters/${counterId}`,
    openCounter: (counterId: number) => `/api/customer/pager/counters/${counterId}/open`,
    pauseCounter: (counterId: number) => `/api/customer/pager/counters/${counterId}/pause`,
    closeCounter: (counterId: number) => `/api/customer/pager/counters/${counterId}/close`,
    callNext: (counterId: number) => `/api/customer/pager/counters/${counterId}/call-next`,
    recall: (counterId: number) => `/api/customer/pager/counters/${counterId}/recall`,
    applyTemplate: (branchId: number) => `/api/customer/pager/branches/${branchId}/apply-template`,
  },
  public: {
    branch: (token: string) => `/api/p/${encodeURIComponent(token)}`,
    find: (token: string) => `/api/p/${encodeURIComponent(token)}/find`,
    join: (token: string) => `/api/p/${encodeURIComponent(token)}/join`,
    board: (token: string, version?: number) =>
      `/api/p/${encodeURIComponent(token)}/board${version != null ? `?version=${version}` : ""}`,
    ticket: (code: string) => `/api/t/${encodeURIComponent(code)}`,
    ticketNow: (code: string, version?: number) =>
      `/api/t/${encodeURIComponent(code)}/now${version != null ? `?version=${version}` : ""}`,
    subscribe: (code: string) => `/api/t/${encodeURIComponent(code)}/subscribe`,
    leave: (code: string) => `/api/t/${encodeURIComponent(code)}/leave`,
    rate: (code: string) => `/api/t/${encodeURIComponent(code)}/rate`,
    pickedUp: (code: string) => `/api/t/${encodeURIComponent(code)}/picked-up`,
  },
} as const;
