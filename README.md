# <img src="watch/flock-congress-acb-sticker.png" width="320" alt="Flock Congress by Angry Citizens Brigade">

An open source pilot app that tracks what Congress proposes, changes, and votes on, with sources you can check for yourself.

[Try it out.](https://flock-congress.pages.dev/explorer) · [Release log](CHANGE.log)

## Supported devices

A **desktop or laptop is recommended** for viewing the full graph and timeline. Browser width determines which controls are shown.

| Device | Example viewport widths | Layout |
| --- | --- | --- |
| Desktop or laptop | 1,200–1,440 CSS px | Full map and timeline scrubber. |
| Smartphone | 375–412 CSS px, such as an iPhone SE, iPhone 15, or Pixel 8 at standard settings | The date dropdown replaces the scrubber. |
| Tablet | About 768–1,024 CSS px in portrait, such as an iPad or 11-inch Android tablet | Wider views use the scrubber; split-screen can show the compact layout. |

The timeline switches to the dropdown at 760 CSS pixels or less. These are viewport examples, not a device compatibility guarantee.

## Why this matters

A few lines in a long bill can change what the government is allowed to do, what it must tell Congress, or what the public can find out. Those lines can be rewritten, renumbered, or moved into another bill. If people can’t follow how text is moving around before a vote, it’s harder to ask their representatives about it while there’s still time to act, and harder to hold them accountable afterward.

Flock Congress helps you follow those lines without already knowing how Congress works:

- **Follow verified changes across drafts and bills.** See where wording appeared, what changed, and the sources that connect the two.
- **Replay the public record.** Move through drafts, amendments, signed letters, and votes by date. The board shows each chamber’s path and where they come together.
- **Check who did what.** Open an event to see who publicly took the action, how they did it, and the source. If the record doesn’t say who wrote the wording, we leave authorship unknown.
- **See what to watch out for next.** A separate dotted timeline shows possible next steps and rough dates. Keep an eye on the wording and the next decision without mistaking a forecast for a scheduled vote.
- **Learn as you go.** Open a bill, section, or unfamiliar term for a plain-English explanation. Start with the evidence and follow the original source when you want to dig deeper.

## What the pilot covers

We’re testing this approach on two threads in the fiscal year 2027 **National Defense Authorization Act (NDAA)** and **Intelligence Authorization Act (IAA)**. We follow these provisions into another bill when published text connects them. We also track the original history of the **Ukraine Support Act (H.R. 2913)** because the [Senate Press Gallery identified its bill number as the intended vehicle for temporary government funding](https://www.periodicalpress.senate.gov/thursday-december-3-2026/). If funding and defense legislation move together, that bill number could carry new text worth checking for both tracked Israel provisions. The [House-passed Ukraine text](https://www.govinfo.gov/app/details/BILLS-119hr2913eh) and the procedural step do not establish that connection. No published replacement text or filing has linked the Israel provisions or the Iran funding cutoff draft to H.R. 2913.

| What we’re following | Where to start | What we check |
| --- | --- | --- |
| U.S.–Israel defense technology cooperation | [House-passed H.R. 8800 §219](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=UNITED%20STATES%2DISRAEL%20DEFENSE%20TECHNOLOGY%20COOPERATION%20INITIATIVE); Senate committee-reported §1217, identified in the [Nov. 10 letter](https://www.vanhollen.senate.gov/imo/media/doc/leadership_ndaa_israel_provisions_letter.pdf#page=1). | Is comparable language in a later draft, possibly under a different section number? Check who oversees the work, what it covers, and what Congress must be told. |
| U.S.–Israel intelligence sharing, including counterterrorism | [Submitted S.Amdt. 6574 §618](https://www.govinfo.gov/content/pkg/CREC-2026-07-13/html/CREC-2026-07-13-pt1-PgS3754-2.htm#:~:text=SEC.%20618.%20UNITED%20STATES%2DISRAEL%20INTELLIGENCE%20SHARING); related [standalone intelligence bill S. 4615 §622](https://www.govinfo.gov/content/pkg/BILLS-119s4615rs/html/BILLS-119s4615rs.htm). | Follow both bills and amendments. Check for expanded counterterrorism sharing and the requirement to document a decision to materially limit sharing. Disappearance from one bill does not resolve the other. |

**What’s outside the pilot:** every bill or vote in Congress, real-time coverage, private discussions, and guesses about who drafted the text or why. A missing entry means the tracker doesn’t have a record of it. A request to remove a provision is recorded separately from any later change in the bill.

Congress doesn’t use this repository. We use Git to preserve our own record of the evidence, and the board to make that record easier to explore.

## See the app

**Watch a six-second bill replay.** As you move from July 22 to September 14, the board shows H.R. 8800 going from House passage to Senate review.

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

- Choose **Act** or **Bill filters** to focus the map. The **Ukraine Support Act** is the last option in **Act**. Checking or unchecking an Act immediately updates the board, timeline, date menus, bill filters, and activity list. Start at [the introduced text](https://flock-congress.pages.dev/explorer?replay=ukraine-introduced), then use the dated badges or **Jump to:** to follow the House rule and votes, Senate receipt and calendar, and the postponed procedural vote. The education hat opens the guide to reading Congress’s bill references.
- **Today** is the default. Use **Jump to:** or the timeline to move among historical actions, scheduled votes, and forecasts. Forecasts are not confirmed events.
- **New activity** shows only activity on the selected day, with one count per activity and a plain-English explanation. Choose a new badge to center and highlight it on the map. Scheduled events and forecasts are labeled.
- A book and bill number open a published version. A separate badge records a distinct action or version. 👀 marks wording or a potential route to watch, not an outcome.

## Run it yourself

You can run a local copy of the tracker with Git and Python 3.9 or newer. No package install, database or API key is required.

```sh
git clone https://github.com/angry-citizens-brigade/flock_congress.git
cd flock_congress
python3 scripts/build_site.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [Track bills and provisions](http://127.0.0.1:8000/explorer.html) after starting the server. A push to GitHub does not publish the site. For testing and hosting instructions, see [AGENTS.md](AGENTS.md).

## License

The project’s code and documentation are available under the [MIT License](LICENSE). The Flock Congress and Angry Citizens Brigade names, logos, wordmarks, and branding artwork are not covered by that license. This includes the logo artwork in `watch/flock-congress-*.png` and branding visible in screenshots. Third-party source materials retain their own terms.
