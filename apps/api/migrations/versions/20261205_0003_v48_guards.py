"""Guard historical snapshots, review provenance and party tenant boundaries."""

from alembic import op

revision = "20261205_0003"
down_revision = "20261205_0002"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
CREATE FUNCTION v48_check_party_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.party_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM v48_parties p JOIN v48_companies c ON c.tenant_id=p.tenant_id
  WHERE p.id=NEW.party_id AND c.id=NEW.company_id
 ) THEN RAISE EXCEPTION 'party tenant mismatch' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER v48_contract_party_scope BEFORE INSERT OR UPDATE ON v48_contracts
 FOR EACH ROW EXECUTE FUNCTION v48_check_party_scope();
CREATE TRIGGER v48_obligation_party_scope BEFORE INSERT OR UPDATE ON v48_obligations
 FOR EACH ROW EXECUTE FUNCTION v48_check_party_scope();
CREATE TRIGGER v48_link_party_scope BEFORE INSERT OR UPDATE ON v48_links
 FOR EACH ROW EXECUTE FUNCTION v48_check_party_scope();
CREATE FUNCTION v48_check_review_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM v48_documents d WHERE d.id=NEW.document_id
  AND d.company_id=NEW.company_id AND d.version_id=NEW.source_version_id)
 THEN RAISE EXCEPTION 'review source mismatch' USING ERRCODE='23514'; END IF;
 IF NEW.processing_job_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM v48_jobs j WHERE j.id=NEW.processing_job_id
  AND j.document_id=NEW.document_id AND j.document_version_id=NEW.source_version_id
  AND j.company_id=NEW.company_id)
 THEN RAISE EXCEPTION 'review interpretation mismatch' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER v48_review_source BEFORE INSERT ON v48_reviews
 FOR EACH ROW EXECUTE FUNCTION v48_check_review_source();
CREATE FUNCTION v48_protect_closing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'immutable closing history'; END IF;
 IF (to_jsonb(NEW)-ARRAY['state','reopened_by','reopened_reason','reopened_at'])
  IS DISTINCT FROM
  (to_jsonb(OLD)-ARRAY['state','reopened_by','reopened_reason','reopened_at'])
 OR OLD.state<>'closed' OR NEW.state<>'reopened'
 OR NEW.reopened_by IS NULL OR NEW.reopened_at IS NULL
 OR coalesce(length(trim(NEW.reopened_reason)),0)=0
 THEN RAISE EXCEPTION 'immutable closing snapshot'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER v48_closing_history BEFORE UPDATE OR DELETE ON v48_closings
 FOR EACH ROW EXECUTE FUNCTION v48_protect_closing();
CREATE TRIGGER v48_matches_immutable BEFORE UPDATE OR DELETE ON v48_matches
 FOR EACH ROW EXECUTE FUNCTION v48_reject_history_mutation();
CREATE TRIGGER v48_transfers_immutable BEFORE UPDATE OR DELETE ON v48_transfers
 FOR EACH ROW EXECUTE FUNCTION v48_reject_history_mutation();
CREATE TRIGGER v48_links_immutable BEFORE UPDATE OR DELETE ON v48_links
 FOR EACH ROW EXECUTE FUNCTION v48_reject_history_mutation();
""")


def downgrade():
    op.execute("""
DROP TRIGGER v48_matches_immutable ON v48_matches;
DROP TRIGGER v48_transfers_immutable ON v48_transfers;
DROP TRIGGER v48_links_immutable ON v48_links;
DROP TRIGGER v48_closing_history ON v48_closings;
DROP FUNCTION v48_protect_closing();
DROP TRIGGER v48_review_source ON v48_reviews;
DROP FUNCTION v48_check_review_source();
DROP TRIGGER v48_contract_party_scope ON v48_contracts;
DROP TRIGGER v48_obligation_party_scope ON v48_obligations;
DROP TRIGGER v48_link_party_scope ON v48_links;
DROP FUNCTION v48_check_party_scope();
""")
