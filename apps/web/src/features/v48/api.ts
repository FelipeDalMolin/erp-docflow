export type Row = Record<string, any>;
export type Session = {
  id: string;
  name: string;
  username: string;
  password_change_required: boolean;
  csrf: string;
  companies: Row[];
};
export type State = Record<string, Row[]> & { role: any; capabilities: any };

let csrf = "";
export function setCsrf(value: string) {
  csrf = value;
}

export async function api(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (options.method && options.method !== "GET") {
    headers.set("X-CSRF-Token", csrf);
    if (!headers.has("Idempotency-Key"))
      headers.set("Idempotency-Key", crypto.randomUUID());
  }
  const response = await fetch(`/api/v48${path}`, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  const data = await response
    .json()
    .catch(() => ({ detail: "Resposta inválida do servidor." }));
  if (!response.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : Array.isArray(data.detail)
          ? data.detail
              .map((x: Row) => `${(x.loc || []).join(" · ")}: ${x.msg}`)
              .join("; ")
          : "Não foi possível concluir a operação.";
    if (response.status === 401 && !path.startsWith("/auth/") && path !== "/me")
      window.dispatchEvent(new Event("v48:session-expired"));
    throw new Error(detail);
  }
  return data;
}

export function query(company: string, extra: Record<string, string> = {}) {
  return `?${new URLSearchParams({ company_id: company, ...extra })}`;
}

export function money(value: number | null | undefined) {
  return value == null
    ? "—"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(value / 100);
}

export function minor(value: string) {
  const raw = value.trim().replace(/\s/g, "").replace(/^R\$/, "");
  if (!/^-?(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,\d{1,2})?$/.test(raw))
    throw new Error("Use valor brasileiro, por exemplo 1.234,56.");
  const [integer, decimal = ""] = raw.replace(/\./g, "").split(",");
  const sign = integer.startsWith("-") ? -1 : 1;
  const result =
    sign * (Math.abs(Number(integer)) * 100 + Number(decimal.padEnd(2, "0")));
  if (!Number.isSafeInteger(result) || Math.abs(result) > 9_000_000_000_000)
    throw new Error("Valor fora do limite.");
  return result;
}

export function literal(value: number | null | undefined) {
  return value == null ? "" : (value / 100).toFixed(2).replace(".", ",");
}
export function day(value: string | null | undefined) {
  if (!value) return "—";
  return value.slice(0, 10).split("-").reverse().join("/");
}
export function today() {
  return new Date().toLocaleDateString("sv-SE");
}
export const statusLabels: Record<string, string> = {
  pending: "A revisar",
  accepted: "Revisado",
  deferred: "Adiado",
  rejected: "Rejeitado",
  queued: "Na fila",
  running: "Processando",
  completed: "Concluído",
  partial: "Leitura parcial",
  failed: "Falhou",
  cancelled: "Cancelado",
  open: "Em aberto",
  done: "Concluída",
  payable: "A pagar",
  receivable: "A receber",
  preview: "Em conferência",
  confirmed: "Importado",
  closed: "Fechado",
  reopened: "Reaberto",
  native: "Texto nativo",
  ocr: "OCR local",
  vlm2b: "Visual local 2B",
  vlm4b: "Visual local 4B",
  bank: "Extrato",
  cash: "Caixa manual",
  compensation: "Compensação",
  reversal: "Reversão",
  property: "Imóvel",
  vehicle: "Veículo",
  equipment: "Equipamento",
  other: "Outro",
  person: "Pessoa física",
  organization: "Pessoa jurídica",
};
