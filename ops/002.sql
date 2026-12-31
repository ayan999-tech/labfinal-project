
ALTER TABLE dive ADD COLUMN IF NOT EXISTS catalogue text;
ALTER TABLE decision ADD COLUMN IF NOT EXISTS response text;
ALTER TABLE decision ADD COLUMN IF NOT EXISTS request varchar;
CREATE OR REPLACE FUNCTION protect_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Journal is append only'; END $$;
CREATE OR REPLACE TRIGGER immutable_decision BEFORE UPDATE OR DELETE ON decision
FOR EACH ROW EXECUTE FUNCTION protect_decision();
