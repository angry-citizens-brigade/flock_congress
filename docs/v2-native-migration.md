# Native v2 migration branch

The ordinary Flock interface is the only interface. The existing Act picker, timeline,
activity menu, graph, transport controls, evidence panes and deep links remain the
presentation surface. There is no v1/v2 selector, shadow app or ledger dashboard.

## Source and editorial contract

- `backbone-review/` pins the validated 996-method atlas, snapshot, source ledger and
  disclosure register used by the existing v2 engine. These inputs are not distributed
  as browser assets. The compiler validates matching event IDs, evidence and provenance.
- `scripts/native_backbone.py` adapts that source-backed projection to the native renderer.
  New items require explicit editorial selection. A routine record is not automatically a
  visible badge. Grouped entries clearly label a collection of source events, not a vote.
- The native board currently preserves existing v1 editorial records whose exact source
  identity is not yet reconciled. Twelve existing roll calls are linked to the canonical v2
  roll IDs using the official source and date. The two verified referral motions now
  originate from the v2 projection. Other legacy custody animations still require migration.
  H.R. 1520’s Senate referral and later funding-message receipt, and S. 1353’s House
  and Senate desk observations, preserve source-confirmed positions without a guessed route.
  S. 1353’s Nov. 16 passage notice is separate from Nov. 17 receipt and desk hold.
- S. 1353's December 21 presentment is a static observed presidential position, not
  a guessed delivery route. Its December 22 enrolled print is publication, not a return
  to the enrolling clerk. Five other written proposals and their five dispositions on
  December 18 are editorially grouped in one native entry, not ten separate board badges.
- The existing Dated records section links the public Git Congress archive and keeps all
  69 disclosed date/custody gaps available. All 50 top-level BillStatus source rows
  for H.R. 2913, H.Res. 518 and H.R. 11245 have been indexed. The ledger contains
  1,152 records, 1,147 classified; five source rows await four method additions.
  This is review coverage, not feature completeness or a full congressional history.
- This branch is not staged or certified for release. Version log records the last
  public release until an actual production release is approved.

## Reproduction and test

Run `python3 scripts/build_site.py` and `python3 -m unittest discover -s tests -v`.
For the focused native root review, serve `dist` only on loopback port 8873 and run
`node tests/browser/native-backbone-review.cjs` on the Mac with Chrome installed.
The browser test interacts with the actual native timeline/board, at desktop and
phone widths, with no overlay. Preserve source IDs, date uncertainty, and no-animation
for partial handoffs when extending editorial coverage. Test the actual deployed
entry point before release; desktop/phone emulation is not a physical-device check.
