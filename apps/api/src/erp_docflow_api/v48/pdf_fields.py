"""Human-facing, exact formatting of accepted review values."""

from datetime import date

LABELS = {
    "document_kind": "Tipo de documento",
    "amount_minor": "Valor principal (R$)",
    "issued_on": "Emissão",
    "due_on": "Vencimento",
    "counterparty": "Contraparte",
    "description": "Descrição",
}
KINDS = {
    "invoice": "Nota / fatura",
    "bill": "Cobrança / boleto",
    "bank_receipt": "Comprovante bancário",
    "contract": "Contrato",
    "statement": "Extrato",
    "other": "Outro",
    "unknown": "Não definido",
}


def display(label, value):
    if label == "amount_minor":
        value = f"{value // 100:,}".replace(",", ".") + f",{value % 100:02d}"
    elif label in ("issued_on", "due_on"):
        value = date.fromisoformat(value).strftime("%d/%m/%Y")
    elif label == "document_kind":
        value = KINDS[value]
    return f"{LABELS[label]}: {value}"
