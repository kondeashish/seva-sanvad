-- ============================================================================
-- Migration 008: citizen-initiated escalation opt-in
-- ----------------------------------------------------------------------------
-- After rating 1 or 2, the citizen feedback form now asks whether they want to
-- escalate to a higher authority. Answering Yes auto-triggers the same real
-- escalation effect as an official escalating (status -> 'escalated' + an
-- escalation_history row), so this column is kept purely as an audit marker
-- distinguishing citizen-initiated escalation from official-initiated
-- escalation on the same `status` value. Idempotent.
-- ============================================================================

ALTER TABLE feedback
  ADD COLUMN IF NOT EXISTS citizen_requested_escalation BOOLEAN NOT NULL DEFAULT false;
