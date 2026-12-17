# <img src="watch/flock-congress-acb-sticker.png" width="320" alt="Flock Congress by Angry Citizens Brigade">

An open source pilot app that tracks what Congress proposes, changes, and votes on, with sources you can check for yourself.

[Try it out.](https://flock-congress.pages.dev/) · [Release log](CHANGE.log)

## Supported devices

A **desktop or laptop is recommended** for viewing the full graph and timeline. Browser width determines which controls are shown.

| Device | Example viewport widths | Layout |
| --- | --- | --- |
| Desktop or laptop | 1,200–1,440 CSS px | Full map and timeline scrubber. |
| Smartphone | 375–412 CSS px, such as an iPhone SE, iPhone 15, or Pixel 8 at standard settings | The date dropdown replaces the scrubber. |
| Tablet | About 768–1,024 CSS px in portrait, such as an iPad or 11-inch Android tablet | Wider views use the scrubber; split-screen can show the compact layout. |

The timeline switches to the dropdown at 760 CSS pixels or less. These are viewport examples, not a device compatibility guarantee.

## Why this matters

Because our messy Congress employees can rewrite, renumber, or move provisions between bills, a bill’s title doesn’t always tell you what’s inside. A few lines can change what the government is allowed to do or what it must tell Congress. Following those lines before a vote gives people time to ask their representatives about them and a public record to check afterward.

Flock Congress helps you follow those lines without already knowing how Congress works:

- **Follow verified changes across drafts and bills.** See where wording appeared, what changed, and the sources that connect the two.
- **Replay the public record.** Move through drafts, amendments, signed letters, and votes by date. The board shows each chamber’s path and where they come together.
- **Check who did what.** Open an event to see who publicly took the action, how they did it, and the source. If the record doesn’t say who wrote the wording, we leave authorship unknown.
- **See what to watch out for next.** A separate dotted timeline shows possible next steps and rough dates. Keep an eye on the wording and the next decision without mistaking a forecast for a scheduled vote.
- **Learn as you go.** Open a bill, section, or unfamiliar term for a plain-English explanation. Start with the evidence and follow the original source when you want to dig deeper.

## What the pilot covers

Flock follows text and votes across four tracks: the FY2027 **National Defense Authorization Act (NDAA)**, the **Intelligence Authorization Act (IAA)**, the **Organ Transplant bill (H.R. 1520)**, and the **Ukraine Support Act (H.R. 2913)**. The app separates published wording, votes, and forecasts about what might move next.

**Where things stood on Dec. 9, 2026:** The House approved using H.R. 1520, originally an organ-transplant bill, to extend most federal funding through March 19, 2027. The Senate filed to end debate on accepting the House’s text but had not agreed to it. The Senate’s separate attempt to advance H.R. 2913 as a funding vehicle fell short, 45–50. That vote was about whether to take up the bill, not a vote on a cutoff of Iran war funding. [House vote](https://clerk.house.gov/Votes/2026343) · [House funding text, Division A](https://docs.house.gov/billsthisweek/20261207/H1520%20ANS%20%28FY%202027%20CR%29.pdf#page=3) · [Senate floor log](https://www.dailypress.senate.gov/?gsid=e6fda890-82c6-48bb-aaf6-861123b0df04)

| What we’re following | Where to start |
| --- | --- |
| U.S.–Israel defense technology cooperation | The earlier broad initiative in House-passed H.R. 8800 §219 and Senate committee-reported S. 4784 §1217 is not in the December House-published defense draft, **H.R. 11244**. Its §1217 is instead about underground cooperation. The draft still contains other military cooperation provisions. [House draft and docket](https://rules.house.gov/bill/119/NDAA-FY-27) · [Earlier Senate text](https://www.govinfo.gov/content/pkg/BILLS-119s4784rs/html/BILLS-119s4784rs.htm) |
| U.S.–Israel intelligence sharing | Division F of the House-published H.R. 11244 contains the IAA. Its §6612 requires notice to Congress within 48 hours when intelligence officials formally direct a significant cut to sharing with Israel, Taiwan, or Ukraine. It does not mandate expanded sharing or ask Congress for permission to cut it. The separate expansion and restrictions in the earlier **S. 4615 §622** are not in this House draft. [House draft and docket](https://rules.house.gov/bill/119/NDAA-FY-27) · [Earlier S. 4615 text](https://www.govinfo.gov/content/pkg/BILLS-119s4615pcs/html/BILLS-119s4615pcs.htm) |
| FISA surveillance renewal | **H.R. 11245** is a separate bill, not the IAA. Under proposed H.Res. 1691, the Clerk would attach it to H.R. 11244 only after both bills pass the House under the rule. The committee’s recommendation is not House adoption or attachment. [Bill text](https://www.govinfo.gov/content/pkg/BILLS-119hr11245ih/html/BILLS-119hr11245ih.htm) · [Proposed rule, §3](https://rules.house.gov/sites/evo-subsites/republicans-rules.house.gov/files/documents/rule_hr11244_hr11245.pdf#page=2) |
| Iran war funding cutoff | The Senate proposal was published as a draft. Separate House amendments were submitted for H.R. 11244. Neither step means Congress voted on a cutoff or added it to either government funding bill. [Senate draft (PDF)](https://www.warren.senate.gov/wp-content/uploads/2026/12/Iran-War-Funding-Amendment.pdf) · [House amendments](https://rules.house.gov/bill/119/NDAA-FY-27#amendments) |

**What’s outside the pilot:** every bill or vote in Congress, real-time coverage, private discussions, and guesses about who drafted the text or why. A missing entry means the tracker doesn’t have a record of it. A request to remove a provision is recorded separately from any later change in the bill.

Congress doesn’t use this repository. We use Git to preserve our own record of the evidence, and the board to make that record easier to explore.

## See the app

**Watch a six-second historical replay.** As you move from July 22 to September 14, the board shows H.R. 8800 going from House passage to Senate review.

[![Play the Flock Congress demo: H.R. 8800 follows the highlighted path from House passage to Senate review.](docs/promo/bill-replay-cover.jpg)](docs/promo/bill-replay.mp4)

[Watch the demo (MP4).](docs/promo/bill-replay.mp4)

**Find the amendment.** On July 22, the amendment icon beside H.R. 8800 and Section 219 at the House node opens Representative Luna (R–FL)’s two amendments.

![July 22 replay highlighting the House node and the amendment icon beside H.R. 8800 and Section 219.](docs/promo/luna-amendment-node.png)

**Read what changed.** The panel explains that amendment 319 replaced the fixed 2030 reporting cutoff and amendment 320 removed some, but not all, references to integration. It links to the amendments and the House-passed text.

![Luna’s amendment panel shows the sponsor, what changed in amendments 319 and 320, and links to the official records.](docs/promo/luna-amendment-panel.png)

## Try it: follow one change

- **Representative Luna (R–FL) · July 22 · change appears in the House-passed text.** Amendment 319 replaced a 2030 cutoff for annual reporting with a requirement that lasts while an executive agent is designated. The fixed end date went away; annual reporting remained. [Amendment 319](https://www.govinfo.gov/content/pkg/CRPT-119hrpt755/html/CRPT-119hrpt755.htm#:~:text=319.%20Luna%20(FL)) · [House-passed §219(e)](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=there%20is%20no%20longer%20an%20executive%20agent).
- **Representative Luna (R–FL) · July 22 · change appears in the House-passed text.** Amendment 320 removed selected mentions of integration. The House-passed text still refers to potential integration into U.S. systems in §219(a)(1). [Amendment 320](https://www.govinfo.gov/content/pkg/CRPT-119hrpt755/html/CRPT-119hrpt755.htm#:~:text=320.%20Luna%20(FL)) · [House-passed §219(a)(1)](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=for%20potential%20integration).
- **Senate signatories · requested removal · Nov. 10.** Their letter asks House and Senate negotiators to exclude House §219, Senate §1217, and intelligence-sharing wording it cites as §618 without naming the exact draft. The request is not a vote, deletion or outcome. [Signed letter](https://www.vanhollen.senate.gov/imo/media/doc/leadership_ndaa_israel_provisions_letter.pdf).

## Read the board

- Use **Act** to choose the subjects you’re following. The Act menu puts text already in a published version above guesses about what might be added. A published draft is not a vote or a law.
- Explorer opens on the Custody board. The [numbered board and its Text Sources overlay](https://flock-congress.pages.dev/explorer?board=legacy) are still available at their own link.
- **Today** is the default, using Eastern time. Use **Jump to:** or the timeline to pick a date or record. The previous and next arrows step one event at a time. On a quiet day, **Play latest activity** animates the most recent recorded day without changing your selected date.
- **New activity on this day** explains what appeared on the selected date. Choose a badge in the list to find it on the map. The dated change trail in a detail panel can take you to an earlier record. Neither changes what Congress did.
- Turn on **👀** to see bills, provisions, or decisions worth watching. Eyes are off by default. Older flags remain in their historical replay; they don’t necessarily describe what to watch today. Use **Hide badges** to see the process diagram on its own.
- On the board, a numbered book opens a specific published bill version. For example, [open the December House defense draft](https://flock-congress.pages.dev/explorer?replay=ndaa-11244-published) or [follow the Senate action on the House’s H.R. 1520 funding text](https://flock-congress.pages.dev/explorer?replay=organ-senate-stopgap-cloture-filed). The education hat explains how to read bill and section references.

## Run it yourself

You can run a local copy of the tracker with Git and Python 3.9 or newer. No package install, database or API key is required.

```sh
git clone https://github.com/angry-citizens-brigade/flock_congress.git
cd flock_congress
python3 scripts/build_site.py
python3 -m unittest discover -s tests
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [Track bills and provisions](http://127.0.0.1:8000/) after starting the server. A push alone does not publish the site. Production uses the exact build verified on staging. See the [release procedure](docs/release.md) and [project guidance](AGENTS.md).

## License

The project’s code and documentation are available under the [MIT License](https://github.com/angry-citizens-brigade/flock_congress/blob/main/LICENSE). The Flock Congress and Angry Citizens Brigade names, logos, wordmarks, and branding artwork are not covered by that license. This includes the logo artwork in `watch/flock-congress-*.png` and branding visible in screenshots. Third-party source materials retain their own terms.
