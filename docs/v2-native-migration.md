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

### December 24: four approved atlas methods

Sheet 4 methods 997–1000 are mirrored exactly in the append-only atlas. All 1,151 canonical ledger events are method-classified, from 1,152 source rows: BillStatus's called and moved descriptions of the June 3 discharge motion are aliases of one action, with both original rows and source clocks preserved in the audit. The notice, offer, debate, preliminary voice opinion and demand are bound to the existing final-vote inspector, not separate final votes. The December 22 GPO enrolled publication is documentation only, not additional custody or enactment. All 69 date/custody holds remain intact, and two older method arguments remain unverified (discharge signature count; support for the later rule vote demand). This is complete classification of the reviewed inventory, not comprehensive Congressional coverage. No remote release.

QA: 64 producer tests, 11 focused native tests, and actual-root desktop 1440×900 and emulated phone 375×667 passed. Full regression: 121/122 initially passed; the legacy badge fixture intermittently read an unpopulated picker at 390/320 widths. The exact isolated rerun passed (13.015 seconds); this is not an uninterrupted 122/122 result. Register checked_at records the 03:35:35 UTC owner approval; actual synchronization/QA was completed about 04:18 UTC. No custody gap was closed on this basis.

Dec. 24: Ukraine Senate receipt (June 8) and July 20 calendar placement, and the standalone FIA committee referrals (Dec. 8), are bound as observations without inferred delivery routes. First reading remains procedural, introduction retains its edition, and the two FIA referrals share one committee position. Source: GovInfo H.R. 2913 PCS and H.R. 11245 IH, previously audited bill-status actions. No ledger/count change. Twelve focused tests and actual-root desktop/phone QA passed; full regression pending.

H.Con.Res. 126 source backfill (Dec. 24): 13 top-level BillStatus rows mapped to 14 canonical records, including floor permissions, preliminary voice opinion and ordered recorded vote from H6842–H6849. Both duplicate submission/roll summaries and consideration clocks are preserved in evidence; receipt and referral are distinct actions. Clerk roll 354 includes all 432 recorded positions (213/208/11). Static House referral/take-up and Senate referral preserve actual known endpoints without suggesting a continuous delivery. 1,165/1,165 classified canonical records, 74 date/custody gaps (69 original plus five disclosed new ones), two prior missing method arguments unchanged. No new atlas IDs, no exhaustive proceedings claim. Producer replay byte-identical; 64 producer and 13 focused native tests, actual root desktop/phone QA passed, full regression pending. Legacy marker failure in initial isolated QA was fixed by excluding an unknown standalone bill color key; repeat passed.

### Dec. 24: native badge contract (local development preview)

The version chip now identifies v2.0.0-dev, not the published v1 release. Atlas column F is rendered on source-bound native action badges as date · Act · text identifier · approved method heading: active past-tense sentence; verified individual metadata is inserted only with compatible actor role and dated identity evidence. No invented Act, attribution, campaign figure or method; unsupported legacy records retain existing labels and their remaining coverage is disclosed (42/162 native records currently have source-bound method stories). Existing evidence panels keep the full wording and related documented actions. Campaign-support amounts lacking a verified coverage period are not inserted into v2 stories. Stable variable width up to 420 board pixels desktop and 260 touch, ellipsis on overflow only. Desktop mouse hover or keyboard focus plays a single scrolling pass; leaving/stopping resets. Phone visible separate Play/Stop, 44px control, no hidden press/hold. Reduced motion opens the static evidence panel. Nothing is auto-scrolled, the viewport stays the same size, and normal badge click opens the original evidence panel. 14 focused tests and actual 1440×900/375×667 replay QA including hover, keyboard, Play/Stop, layout width, source text, and reduced motion passed. Full regression pending. No push or production.

Dec. 25 local NDAA review: all 39 H.R. 11244 and H.Res. 1691/1699 source rows reconciled to 42 new canonical records, two existing shared events enriched without new IDs, 2,160 recorded floor positions from five Clerk rolls, seven raw committee vote tables. 1,207/1,207 classified, 78 date/custody holds (74 previous unchanged plus four), exact text as moved and supporters of demands unresolved. Existing badges only, no new replay stops or invented movements. No remote changes.

Dec. 25 H.R. 8800 and related rule review: 104 of 108 top-level official action rows mapped, 189 new canonical records; all 1,396 admitted records classified, 84 custody/date holds (78 preserved plus six), four source rows explicitly held for two proposed methods (three motions to rise without reporting and one previous question on recommitment under Rule XIX clause 2(b)). This is not full source coverage. Twenty-five Clerk rolls contain 10,875 recorded positions; 13 relevant Rules Committee recorded-vote tables. Committee of the Whole delegate/Resident Commissioner votes remain distinct from House floor voting. July 22 Luna items 319 and 320 were adopted with en bloc 5, not individually recorded votes. September 14 Senate receipt is a static observation with verified receipt time and message actor, not a reconstructed physical route. Existing board editorial stops retained; 65 of 162 native badge stories use the verified atlas contract. Raw-source crosswalk and checksums are retained in the producer review packet. Producer replay is byte-identical; 64 producer, 16 focused native, actual desktop 1440x900 and emulated touch 375x667, and final unchanged 127/127 native regression tests passed. No remote release.

Dec. 25 native action badge review: 29 additional already-classified, non-custody native records now have exact source-bound atlas headings and concise actor/action wording (94 of 162 native story records; not 94 distinct ticker faces). Grouped OR amendment options retain compact collective labels and exact individual stories in the evidence inspector. No new replay stops, ledger edits, route changes, method IDs or gap closures: 1,396 admitted classified, 84 custody/date disclosures and four separately held source rows. Seventeen focused tests, actual-root desktop 1440x900 and touch 375x667, and uninterrupted 128/128 native regression passed. No remote release.

Dec. 25 second native story review: five additional exact non-custody records (S.Amdt. 6574 and 6691 written submissions, Barrasso’s objection to Duckworth’s request rather than a Senate vote, H.Con.Res. 128 Senate agreement completing title correction, S.1353 House notice of Senate concurrence). 99 of 162 native story records now source-bound. Original titles, routes, evidence, group summaries, ledger and all disclosures preserved; the bill-text comparisons remain accessible. No new methods or gap closures. Seventeen focused tests, 12 selected actual-root desktop and touch cases plus integration QA, and uninterrupted 128/128 native regression tests passed. No remote release.

Dec. 25 third native story review: seven verified static observations (original-measure reports/calendar placements for S.4615 and S.4784, H.R.1520 introduction and House/Senate take-up, S.1353 introduction and Senate laying the House message) and the December 16 House fast-track motion add eight source-bound records, bringing coverage to 107 of 162 native story records. Seven unknown delivery routes are not reconstructed; only their observation endpoints are shown. Introductory edition labels and collective action summaries remain distinct from action ticker faces. Preserve exact verified actor metadata in the method inspector without duplicate generic profile enrichment. Ledger, existing replay stops, 1,396 classified admitted events, 84 custody/date disclosures and four held source rows remain unchanged; no new atlas methods or route inference. Eighteen focused tests, actual desktop 1440x900 and emulated touch 375x667 static and action review, and uninterrupted 129/129 native regression passed. No remote release.

Dec. 25 badge readability revision (supersedes the scrolling-ticker interaction above): every record badge keeps its own source month/day. Desktop hover and keyboard focus reveal a static, readable expanded copy in screen coordinates; the original button, train, camera and evidence navigation stay unchanged. Compact faces retain a natural width with an ellipsis at the cap; on touch only clipped faces get an immediately adjacent outlined expand control with no intervening train arrow. The icon reflects direction toward available viewport space, including when only the control remains on-screen. Tap again or outside to dismiss; reduced motion uses the same static disclosure. Verified actual desktop 1440×900, touch 375×667 and 320×874, viewport corner placement, source-bound method wording, 26 desktop/touch replay cases, and 18 focused native tests. Local v2 only; no evidence or remote changes.
