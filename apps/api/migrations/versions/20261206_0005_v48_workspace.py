"""Persist movement classification and typed activity context from the v47 workspace."""

from alembic import op

revision = "20261206_0005"
down_revision = "20261206_0004"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
ALTER TABLE v48_tasks ADD asset_id uuid,
 ADD charge_id uuid,
 ADD forecast_id uuid,
 ADD account_id uuid;
ALTER TABLE v48_tasks ADD FOREIGN KEY(company_id,asset_id) REFERENCES
v48_assets(company_id,id),
 ADD FOREIGN KEY(company_id,charge_id) REFERENCES v48_charges(company_id,id),
 ADD FOREIGN KEY(company_id,forecast_id) REFERENCES v48_forecasts(company_id,id),
 ADD FOREIGN KEY(company_id,account_id) REFERENCES v48_accounts(company_id,id);
ALTER TABLE v48_categories ADD family text NOT NULL DEFAULT '';
CREATE TABLE v48_movement_classifications (
 id uuid PRIMARY KEY, company_id uuid NOT NULL, movement_id uuid NOT NULL UNIQUE,
 party_id uuid REFERENCES v48_parties(id), complement text NOT NULL DEFAULT '',
 status text NOT NULL CHECK(status IN ('draft','reviewed')), version integer NOT
NULL DEFAULT 1,
 updated_at timestamptz NOT NULL DEFAULT now(), actor_id uuid NOT NULL REFERENCES
v48_users(id),
 UNIQUE(company_id,id), FOREIGN KEY(company_id,movement_id) REFERENCES
v48_movements(company_id,id)
);
CREATE TABLE v48_movement_classification_lines (
 id uuid PRIMARY KEY, company_id uuid NOT NULL, classification_id uuid NOT NULL,
 amount_minor bigint NOT NULL CHECK(amount_minor>0), category_id uuid, purpose text
NOT NULL DEFAULT '',
 competence date, cost_center text NOT NULL DEFAULT '', asset_id uuid, contract_id
uuid, charge_id uuid,
 note text NOT NULL DEFAULT '', UNIQUE(company_id,id),
 FOREIGN KEY(company_id,classification_id) REFERENCES
v48_movement_classifications(company_id,id),
 FOREIGN KEY(company_id,category_id) REFERENCES v48_categories(company_id,id),
 FOREIGN KEY(company_id,asset_id) REFERENCES v48_assets(company_id,id),
 FOREIGN KEY(company_id,contract_id) REFERENCES v48_contracts(company_id,id),
 FOREIGN KEY(company_id,charge_id) REFERENCES v48_charges(company_id,id),
 CHECK(purpose IN
('','revenue','expense','passThrough','transfer','capital','asset','other'))
);
CREATE TABLE v48_classification_documents (
 id uuid PRIMARY KEY, company_id uuid NOT NULL, line_id uuid NOT NULL, document_id
uuid NOT NULL,
 FOREIGN KEY(company_id,line_id) REFERENCES
v48_movement_classification_lines(company_id,id),
 FOREIGN KEY(company_id,document_id) REFERENCES v48_documents(company_id,id),
UNIQUE(line_id,document_id)
);
""")


def downgrade():
    op.execute("""
DROP TABLE v48_classification_documents;
DROP TABLE v48_movement_classification_lines;
DROP TABLE v48_movement_classifications;
ALTER TABLE v48_categories DROP COLUMN family;
ALTER TABLE v48_tasks DROP COLUMN asset_id,
 DROP COLUMN charge_id,
 DROP COLUMN forecast_id,
 DROP COLUMN account_id;
""")
