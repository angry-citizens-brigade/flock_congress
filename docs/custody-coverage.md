# Custody coverage from any discovery point

A crawler hit starts a reconciliation, not a new train. Resolve the full
Congress, measure type and number. Pull the official **full action history**,
not just the hit, the latest-action headline or the latest text edition. Work
back to introduction, then follow the same measure to its latest verified
action. Check both chambers. A House passage, a message, Senate receipt and a
committee referral are distinct actions. Use one chronology stop when one
official record documents receipt and referral together, with no guessed clock
time or invented vote.

Compare the official history against both the evidence records and replay
stops. Keep verbatim source references. Duplicate summaries and details of
the same custody stop may map to one board event only with a reviewed reason;
that mapping does not assert the detail has a separate badge. Unknown or
changed official entries need review. Silence is not proof of inactivity: state
**covered through the latest official action** only after reconciliation; a
failed source fetch, a missing introduction or a mismatched latest-action
record is **unverified**, not up to date.

A complete check today does not mean the train is finished. Keep checking until
a clearly sourced terminal disposition or the Congress expires. Do not infer
a handoff from a vote or treat an expired measure as a new Congress's measure.
Use a permanent measure key on every handoff, retaining both the event date
and when we first observed it. Reconcile into a review queue, never directly to
production.

## Local pilot: H.Con.Res. 126

Run after any relevant discovery, even if the hit predates the current stop:

```sh
python3 scripts/check_custody_coverage.py 119:hconres:126
# Offline for replay or verification:
python3 scripts/check_custody_coverage.py 119:hconres:126 --xml path/to/BILLSTATUS-119hconres126.xml
```

Exit 0 means the known official custody history matches; exit 1 lists actual
gaps or new actions for review; exit 2 means coverage couldn't be verified.
Zero is not a publication or completeness guarantee for other measures.
Add each new train's reviewed mappings to `docs/custody-coverage.json`
before enabling its check. Compare GovInfo with the official chamber schedule
for announced future actions; a schedule is not a disposition. The script
does not write to the board, use credentials, or send notifications.
