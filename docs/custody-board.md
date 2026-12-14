# Custody board

Explorer opens on Custody with all Acts enabled unless the link specifies a filter. Existing `board=custody` replay links still work. Use `board=legacy` for the numbered board and its Text Sources overlay. Both views use the same timeline, Act filters and evidence panes.

The two chamber lanes have their own enrolling clerks. The optional conference is a floating card between the enrolling clerks with no arrows. Fog dims unvisited routes. The board shows the current action and relevant procedural context alongside the bill’s text history. Earlier procedural badges return when you scrub back. The President is the only Executive holder. Law and no law are terminal outcomes. Agreement to identical text permits enrollment but does not by itself prove delivery to an enrolling clerk.

For each recorded frame:
- A documented transfer adds a row below the background arrow label or adds a new arrow if there is no matching connection. Labels use the clearance between cards, and whole stacks are measured so follow-up labels never cover a node. An earlier passage vote stays at its own replay stop; do not duplicate it on a later cross-chamber receipt. A vote only appears on a cross-chamber edge if explicitly recorded as part of that transfer.
- The text train changes location along the vertices of the actual arrow. The lead bill badge keeps its identity and source. Each new text version gets a new badge at the tail. A proposal, adoption and chamber passage remain distinct; the old badge is not rewritten. Superseded editions and proposals stay in the visible text history; only current-text emphasis changes. Historical badges are not claims that those versions were transmitted on the current arrow. The approved rewrite opens its vote and source text; the draft opens its separate publication record. Procedural and decision records remain at the holder, with no parked duplicate of the bill badge. The board highlights the current action and keeps earlier steps visible but quieter. Procedure, finalization, and related local documents have their own chronological badges. Finalization uses a magnifier. Each badge opens its evidence directly; no counted pools.
- House flags point up and Senate flags down; both stack in top-to-bottom order.
- Scheduled actions and forecasts do not move a train. The Organ signing proves enactment, not the time at which the preceding prints and deliveries occurred; those connecting legs are dashed and explicitly labeled as implied.

For new verified routing events, an evidence record can declare `custodyRoute` with `billKey`, `from`, `to`, `label`, optional linked `vote`, and a list of `documents` actually transmitted beyond the lead bill. The `from` must match the current holder. Keep the citation that establishes receipt on the routing record. Do not use `custodyRoute` simply because a vote passed or a document names another chamber. `custodyKind: "finalization"` records a local finalization action without moving the train.

Run `node tests/custody.test.cjs` for custody-state checks and `python3 -m unittest discover -s tests -v` for the Explorer, including the headless Chromium interaction tests.

## Replay acceptance checks

Walk the actual board from introduction to signing. At each stop, the title and highlighted node or arrow should make clear who acted, what changed, and whether the bill moved, without relying on the Jump to menu. Check the settled board as well as the animation.

- Clicking a timeline date or Jump to today shows the settled board without playing intervening stops. A quiet Today keeps the latest recorded board. The same control reads Replay day while on Today. If a recorded action is off-screen, Zoom out and replay fits the board and plays the missed action’s day, not necessarily Today. The arrows still step one event at a time.

- On June 23, the House vote stays at the House. On June 24, show the Senate receipt and referral on their own wire, without repeating the June 23 voice-vote badge.
- On November 19, the Senate text and adoption badges append. Passage gets its own later badge. Receipt comes on a later replay step.
- On December 8–9, distinguish posting a funding proposal from House approval, then from Senate agreement. The bill number stays the same while the version badges change by addition, not mutation.
- H.Con.Res. 128 is separate from H.R. 1520: the House floor agrees on Dec. 10, the Senate receives the House message at 6:42 p.m. ET that day, and the Senate agrees by unanimous consent on Dec. 11. Keep the same wire, but only label the transfer relevant to the selected action. After receipt, append the separate resolution to the H.R. 1520 row at its receipt position. Later actions go to its right. Docking does not change either badge’s evidence. The clerk is the recipient of the instruction, not the origin of the resolution. Do not put the resolution on the bill’s signing route.
- At signing, keep the exact signing action distinct from the Dec. 11 presentment (clock time not listed) and the undated enrollment. Rewind to make sure the earlier badge and its evidence return.

## Append-only badge contract

For every forward replay step, the previous text-badge sequence must be a prefix of the new one, with the same identities, visible labels, icons and evidence targets. The approved government funding rewrite enters with the Frankenstein icon; the original bill and the separately posted proposal keep their book icons. The introduced bill and its original text share one original badge. Changing current-text emphasis is not a rewrite. Keep every local action badge, including decisions and procedural votes, with its original evidence for as long as the bill stays with that holder. Test the entire badge row as an unchanged prefix across those stops, not only the documents. Append new actions and text in order, without wrapping the row. If one action produces a new text edition, append the decision first and the resulting text after it. A verified transfer retires local procedure from view rather than sending it to the destination. Only a verified transfer changes the train’s holder. Rewinding restores the exact text sequence for the selected stop; it never shows a future version. Run the browser replay test for changes to these rules.

The board opens centered at Fit with panning room on all four sides. Drag with the mouse without turning on Pan first, or swipe on touch screens. A short click still opens a badge. Wheel zoom is on by default and keeps the point under the cursor steady; Shift-scroll, horizontal gestures, and the Wheel zoom switch preserve native scrolling. Pinch stays available. The zoom buttons and double-click work inside a fixed viewport, and stepping through the replay does not reset a user’s manual camera position.

All text on the Custody map stays at or above 5 pt after zoom. Node cards make room for wrapped text, and routes reconnect to those cards. On narrow screens, labels can move out of a crowded corridor to avoid overlaps; long trains stay unwrapped and can be panned.

Recorded vote badges spell out the verified yes and no counts. Voice votes and agreement without objection show the method, not a made-up tally. A referral, committee report, calendar listing, or chamber receipt is not itself a new text edition.

A dotted train border marks a superseded text version (including the lead bill when appropriate) or a posted draft. The current verified text and action keep solid borders. Dots on a superseded edition do not imply that it was never adopted. Its evidence pane starts with **Version out of date** and names the current text badge at the selected replay stop. The link closes the pane and focuses that exact badge without changing the replay. Procedural, decision, consent and finalization badges use square corners and solid borders at every age. Retained older actions say **Earlier action**, not that a vote was superseded. A draft that has not been replaced does not show the out-of-date banner.

Badges switch on or off in place without flying, fading, or scaling. In forward playback, an edge label opens its path before the train moves, and destination badges appear after docking. Rewind removes those destination badges before the train returns, restores the earlier badges at their node after docking, and then removes the edge label. The order of badge changes is reversed; reduced motion shows the settled board immediately.

Route geometry is shared by arrows and train motion. Single arrivals are centered on their node face; shared faces get evenly spaced ports, with aligned banks reserving room for turning arrows. Orthogonal turns use the midpoint of a clear corridor. The Organ enrollment leg leaves the top of Senate Floor and enters the bottom of the House Enrolling Clerk, rather than running over the normal in-lane enrollment arrows. House and Senate presentment meet distinct ports on the President card. These geometry changes do not change the underlying evidence or turn inferred timing into a documented handoff.

## NDAA and standalone IAA pilot

- H.R. 8800 keeps its introduced, committee-reported, and House-passed editions. Procedural rules votes and the two amendments adopted in a group remain separate records. House passage does not move the text to the Senate; the September 14 receipt is the verified handoff.
- S. 4784 is its own original Senate bill. Its filing, submitted amendments, and failed motion to end debate do not move it to another holder or change its text. Original Senate committee reports can light the report-to-calendar route without inventing a separate referral of a numbered bill.
- H.R. 11244 starts from its separate introduced and referred package. The rejected December 10 debate rule did not pass the NDAA, add H.R. 11245, or merge the earlier House and Senate bills into it. The listed Rules meeting is procedural, not a result.
- S. 4615 is the standalone IAA. Its committee vote and calendar placement do not pass it. Division F (IAA text) belongs to the December NDAA print; that does not make the standalone S. 4615 train a component of the package. The pilot does not assert a line-by-line match.

### Review gate for a new trail

Use the approved Organ replay as the interaction baseline, not as proof of another bill's path. Personally walk the combined board forward and spot-check rewind, then have independent reviewers check custody evidence and the rendered experience. Before handing off, run the original Organ browser cases plus the new trail's single- and mixed-Act cases. Check that proposals and votes append in order, an actual transfer lights only its own path, and the highlighted actor is not mistaken for the bill's holder. Check the evidence pane at ambiguous stops and verify the exact link, timestamp precision, and what the action did not do. Add a regression for each defect found so the owner does not have to find it again by replaying the board.

### Rules and procedure evidence

Every rules pane leads with the actual terms: the starting text, how much debate, which amendments are allowed or blocked, any conditions for attaching another text, and the result at that exact stop. Link the operative resolution and the report’s amendment list when available. Do not use the bill’s policy summary in place of the rule. A later vote or amendment does not belong on an earlier pane as an outcome already known.
