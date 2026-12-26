BEGIN;
ALTER TABLE audit_event
  ADD COLUMN zone_id uuid REFERENCES zone(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD COLUMN state_id uuid REFERENCES state(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT geography_subject CHECK (num_nonnulls(zone_id, state_id) <= 1);
CREATE INDEX audit_event_zone_id_occurred_at_idx ON audit_event(zone_id, occurred_at);
CREATE INDEX audit_event_state_id_occurred_at_idx ON audit_event(state_id, occurred_at);
COMMIT;
