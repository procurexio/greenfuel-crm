# Phase 13 design handoff

Design only. No complaint routes, submission tokens, workflow automation, service records or notification triggers have been introduced.

## Intake and authorization

Use FR-07 through FR-12 and FR-29 as the baseline. Confirm mandatory fields, initial status code and sample forms before generating migrations. An active Plant Admin selects a permitted owning plant for a manual phone, WhatsApp or email complaint. Validate the customer link and any dealer route at submission. Resolve a missing or out-of-scope customer through IT without revealing unrelated records. IT oversight grants no operational write.

Dealer code or QR intake remains separate. Confirm token issuance, rotation, throttling, attachments and approval policy before public release. Derive the plant from an active dealer on the server. Reject missing or ambiguous routing. Never transfer existing cases when a dealer changes route.

| Information | Proposed capture and validation |
|---|---|
| Identity and dates | Internal UUID, unique human reference, complaint date, server registration instant, source, creator or authorized dealer submission identity |
| Customer | Customer ID and original name, phone, optional email, service address, city, postal code, state and zone as supplied and validated. Preserve the snapshot independently of later profile updates. No inferred plant to zone mapping. |
| Dealer and billing | Optional dealer ID and original dealer code, external SAP invoice reference and purchase date if available. No invoice generation. Delivery Challans belong to after-sales dispatch. |
| Product | Reported model and serial verbatim, nullable verified unit ID, issue description, category and authorized supporting files. Never import private information from another plant based only on a serial. |
| Operational state | Owning plant, initial New Complaint state, state transition time, actor and reason. Preserve repeat complaint linkage separately from reopening. |

## Product identification

- Known serial. Use the approved case-sensitive comparison after trimming outer ASCII spaces. Check authorized plant and identity consistency before linking the UUID. Never treat a match as ownership proof.
- Unknown, unreadable or unverified. Preserve what was supplied, leave the verified ID empty and define the pending verification path before rollout. Never synthesize a serial. A verified unit is not a universal intake prerequisite.
- Mismatch or cross-plant match. Keep separate original, field, receipt and diagnosis observations with source, actor, time and evidence. Do not disclose a remote customer or silently reassign the unit. Confirm review authority and handling before implementation.

## Transactions and history

Proposed registration transaction validates current access, deduplicates retries with an intake key, allocates a unique reference and writes the complaint, immutable intake snapshot, initial status event and audit. Return the reference only after commit. Reject stale transitions. Keep prior assignment rows with plant, actor, time and change reason. Reassignment removes the earlier engineer's edit authority. Validate active engineer membership and queue the approved assignment event in the same transaction. Recheck eligibility at delivery.

Build service history from authorized source records keyed by complaint and verified unit UUID. Preserve repeat complaints, assignments, visits including Customer Not Available, observations, on-site resolutions, RTP decisions, pickup scheduling and completion, gate receipt and GRN, BRC diagnosis, repairs, spare-part usage, QC, Delivery Challan, dispatch, courier tracking, delivery and closure. Order by event time and stable ID. Enforce plant, assignment and role access before projection. No invented events or unrestricted cross-plant history.

## Ownership and policy gates

The registration customer and dealer are immutable initial associations. Names shown from masters can change. The registration timeline records actual actions and times, not previous field values or proof of ownership. If transfers are later approved, propose dated ownership periods per unit with restricted customer reference, evidence, authorizer, reason, prior link and one open period. Reject overlap and update periods and audit atomically. Never backfill ownership from a complaint. A replacement would require a distinct unit UUID and a governed predecessor relationship. No transfer, replacement or cross-plant service authority is approved.

Defer warranty length, start, eligibility, purchase evidence, exclusions, replacement authorization, unrepairable outcomes, serial lineage and paid repair policy. Obtain explicit decisions before implementing any of them.

Use one SLA evaluator for views, reports and exports. Confirmed whole-day bands are 0–2 green, 3–5 yellow, 6–7 red and over 7 critical red. Confirm the clock start and stop, timezone, day boundaries, business calendar, Sundays, holidays, holds, reopening, stage thresholds and alert recipients. Proposed elapsed registration-to-closure aging does not restart on reassignment. Confirm closure authority and exception handling separately.
