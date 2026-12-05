"""Pure boundary tests complement the separate real-document acceptance suite."""

import pytest
from pydantic import ValidationError

from erp_docflow_api.v48.banking import parse_statement
from erp_docflow_api.v48.processing_task import literal_date, literal_money
from erp_docflow_api.v48.schemas import ObligationInput


def test_ofx_identity_and_signed_cents():
    value = (
        b"<OFX><BANKTRANLIST><STMTTRN><DTPOSTED>20261020120000"
        b"<TRNAMT>-100.01<FITID>abc123<NAME>Boundary test"
        b"</STMTTRN></BANKTRANLIST></OFX>"
    )
    result = parse_statement(value, "input.ofx")
    assert result["rows"][0]["amount_minor"] == -10001
    assert "abc123" in result["rows"][0]["external_id"]
    assert result["rows"][0]["happened_on"] == "2026-10-20"


@pytest.mark.parametrize("value", ["100.01", "1,234", "1e4", ""])
def test_visual_output_cannot_guess_money_format(value):
    with pytest.raises(ValueError):
        literal_money(value)


def test_literal_extraction_preserves_precision_and_date():
    assert literal_money("R$ 1.234,01") == 123401
    assert literal_date("05/12/2026") == "2026-12-05"
    with pytest.raises(ValueError):
        literal_date("31/02/2026")


def test_commands_reject_invented_actions_and_float_money():
    with pytest.raises(ValidationError):
        ObligationInput.model_validate(
            {
                "title": "Boundary",
                "direction": "payable",
                "competence": "2026-12-01",
                "charges": [{"amount_minor": 10.01, "due_on": "2026-12-02"}],
                "auto_pay": True,
            }
        )
