"""Bounded, typed commands. No arbitrary entity/effect catalogue."""

from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictInt, model_validator

Text = Annotated[str, Field(min_length=1, max_length=300)]
Minor = Annotated[StrictInt, Field(gt=0, le=9_000_000_000_000)]
SignedMinor = Annotated[StrictInt, Field(ge=-9_000_000_000_000, le=9_000_000_000_000)]
Direction = Literal["payable", "receivable"]


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class PartyInput(Command):
    name: Text
    kind: Literal["person", "organization"] = "organization"
    identifier: str | None = Field(default=None, max_length=80)
    roles: list[
        Literal["supplier", "customer", "partner", "owner", "tenant", "other"]
    ] = Field(default_factory=list, max_length=6)
    aliases: list[Text] = Field(default_factory=list, max_length=30)


class CompanyInput(Command):
    name: Text
    identifier: str | None = Field(default=None, max_length=80)


class AssetInput(Command):
    name: Text
    kind: Literal["property", "vehicle", "equipment", "other"]
    identifier: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, max_length=500)
    notes: str = Field(default="", max_length=3000)


class ContractInput(Command):
    title: Text
    party_id: UUID | None = None
    asset_id: UUID | None = None
    direction: Direction
    amount_minor: Minor
    starts_on: date
    ends_on: date | None = None
    due_day: Annotated[StrictInt, Field(ge=1, le=31)]
    notes: str = Field(default="", max_length=3000)

    @model_validator(mode="after")
    def dates(self):
        if self.ends_on and self.ends_on < self.starts_on:
            raise ValueError("Fim deve ser posterior ao início.")
        return self


class ContractAmendment(ContractInput):
    expected_version: Annotated[StrictInt, Field(ge=1)]
    reason: Text


class RecurrenceInput(Command):
    period: date


class CategoryInput(Command):
    family: str = Field(default="", max_length=160)
    name: Text
    direction: Literal["payable", "receivable", "both"] = "both"
    code: str | None = Field(default=None, max_length=100)
    account_code: str | None = Field(default=None, max_length=100)
    valid_from: date


class AccountInput(Command):
    name: Text
    bank_code: str = Field(default="", max_length=20)
    opening_balance_minor: SignedMinor | None = None
    opening_on: date | None = None

    @model_validator(mode="after")
    def opening_pair(self):
        if (self.opening_on is None) != (self.opening_balance_minor is None):
            raise ValueError("Saldo inicial e data-base devem ser informados juntos.")
        return self


class ChargeInput(Command):
    amount_minor: Minor
    due_on: date


class ObligationInput(Command):
    title: Text
    direction: Direction
    competence: date
    party_id: UUID | None = None
    asset_id: UUID | None = None
    contract_id: UUID | None = None
    source_document_id: UUID | None = None
    source_review_id: UUID | None = None
    charges: list[ChargeInput] = Field(min_length=1, max_length=120)


class AllocationInput(Command):
    charge_id: UUID
    amount_minor: Minor


class SettlementInput(Command):
    direction: Direction
    happened_on: date
    method: Literal["bank", "cash", "compensation"]
    note: Text
    allocations: list[AllocationInput] = Field(min_length=1, max_length=100)
    movement_ids: list[UUID] = Field(default_factory=list, max_length=100)


class ReversalInput(Command):
    happened_on: date
    reason: Text


class TransferInput(Command):
    debit_id: UUID
    credit_id: UUID
    note: Text


class SplitItem(Command):
    category_id: UUID
    amount_minor: Minor


class SplitInput(Command):
    expected_version: Annotated[StrictInt, Field(ge=1)]
    items: list[SplitItem] = Field(min_length=1, max_length=50)


class ForecastInput(Command):
    title: Text
    direction: Direction
    amount_minor: Minor
    expected_on: date
    notes: str = Field(default="", max_length=3000)


class TaskInput(Command):
    asset_id: UUID | None = None
    charge_id: UUID | None = None
    forecast_id: UUID | None = None
    account_id: UUID | None = None
    title: Text
    due_on: date | None = None
    document_id: UUID | None = None
    contract_id: UUID | None = None
    notes: str = Field(default="", max_length=3000)


class TaskStatus(Command):
    status: Literal["open", "done"]
    expected_version: Annotated[StrictInt, Field(ge=1)]


class Evidence(Command):
    page: Annotated[StrictInt, Field(ge=1, le=10000)] | None = None
    quote: str = Field(default="", max_length=2000)
    basis: Literal["source", "manual"] = "manual"


class AcceptedFields(Command):
    document_kind: Literal[
        "invoice", "bill", "bank_receipt", "contract", "statement", "other", "unknown"
    ] = "unknown"
    amount_minor: Annotated[StrictInt, Field(ge=0, le=9_000_000_000_000)] | None = None
    issued_on: date | None = None
    due_on: date | None = None
    counterparty: str = Field(default="", max_length=300)
    description: str = Field(default="", max_length=3000)
    evidence: dict[str, Evidence] = Field(default_factory=dict, max_length=6)


class ReviewInput(Command):
    expected_version: Annotated[StrictInt, Field(ge=1)]
    decision: Literal["accepted", "deferred", "rejected"]
    fields: AcceptedFields
    note: Text
    processing_job_id: UUID | None = None


class LinkInput(Command):
    party_id: UUID | None = None
    asset_id: UUID | None = None
    contract_id: UUID | None = None
    obligation_id: UUID | None = None
    evidence: Evidence
    note: Text

    @model_validator(mode="after")
    def exclusive(self):
        if (
            sum(
                x is not None
                for x in (
                    self.party_id,
                    self.asset_id,
                    self.contract_id,
                    self.obligation_id,
                )
            )
            != 1
        ):
            raise ValueError("Escolha exatamente um alvo de vínculo.")
        return self


class JobInput(Command):
    provider: Literal["native", "ocr", "vlm2b", "vlm4b"] = "native"
    page: Annotated[StrictInt, Field(ge=1, le=10000)] = 1


class CloseInput(Command):
    period: date
    note: Text


class GeneratedInput(Command):
    review_id: UUID
    title: Text


class MovementClassificationLine(Command):
    amount_minor: Minor
    category_id: UUID | None = None
    purpose: Literal[
        "", "revenue", "expense", "passThrough", "transfer", "capital", "asset", "other"
    ] = ""
    competence: date | None = None
    cost_center: str = Field(default="", max_length=160)
    asset_id: UUID | None = None
    contract_id: UUID | None = None
    charge_id: UUID | None = None
    note: str = Field(default="", max_length=1000)
    document_ids: list[UUID] = Field(default_factory=list, max_length=30)


class MovementClassificationInput(Command):
    expected_version: int = Field(ge=0)
    status: Literal["draft", "reviewed"]
    party_id: UUID | None = None
    complement: str = Field(default="", max_length=1000)
    lines: list[MovementClassificationLine] = Field(min_length=1, max_length=50)
