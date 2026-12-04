# <img src="watch/flock-congress-acb-sticker.png" width="320" alt="Flock Congress by Angry Citizens Brigade">

An open source pilot app that tracks what Congress proposes, changes, and votes on, with sources you can check for yourself.

[Try it out.](https://flock-congress.pages.dev/explorer)

## Why this matters

A few lines in a long bill can change what the government is allowed to do, what it must tell Congress, or what the public can find out. Those lines can be rewritten, renumbered, or moved into another bill. If people can’t follow how text is moving around before a vote, it’s harder to ask their representatives about it while there’s still time to act, and harder to hold them accountable afterward.

Flock Congress helps you follow those lines without already knowing how Congress works:

- **Follow verified changes across drafts and bills.** See where wording appeared, what changed, and the sources that connect the two.
- **Replay the public record.** Move through drafts, amendments, signed letters, and votes by date. The board shows each chamber’s path and where they come together.
- **Check who did what.** Open an event to see who publicly took the action, how they did it, and the source. If the record doesn’t say who wrote the wording, we leave authorship unknown.
- **See what to watch out for next.** A separate dotted timeline shows possible next steps and rough dates. Keep an eye on the wording and the next decision without mistaking a forecast for a scheduled vote.
- **Learn as you go.** Open a bill, section, or unfamiliar term for a plain-English explanation. Start with the evidence and follow the original source when you want to dig deeper.

## What the pilot covers

We’re testing this approach on two threads in the fiscal year 2027 **National Defense Authorization Act (NDAA)** and **Intelligence Authorization Act (IAA)**. We follow these provisions into another bill if the published wording gives us a reason to. That doesn’t bring the rest of the bill into scope.

| What we’re following | Where to start | What we check |
| --- | --- | --- |
| U.S.–Israel defense technology cooperation | [House-passed H.R. 8800 §219](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=UNITED%20STATES%2DISRAEL%20DEFENSE%20TECHNOLOGY%20COOPERATION%20INITIATIVE); Senate committee-reported §1217, identified in the [Nov. 10 letter](https://www.vanhollen.senate.gov/imo/media/doc/leadership_ndaa_israel_provisions_letter.pdf#page=1). | Is comparable language in a later draft, possibly under a different section number? Check who oversees the work, what it covers, and what Congress must be told. |
| U.S.–Israel intelligence sharing, including counterterrorism | Proposed Senate amendment §618; related [standalone intelligence bill S. 4615 §622](https://www.govinfo.gov/content/pkg/BILLS-119s4615rs/html/BILLS-119s4615rs.htm). | Follow both bills and amendments. Check for expanded counterterrorism sharing and the requirement to document a decision to materially limit sharing. Disappearance from one bill does not resolve the other. |

**What’s outside the pilot:** every bill or vote in Congress, real-time coverage, private discussions, and guesses about who drafted the text or why. A missing entry means the tracker doesn’t have a record of it. A request to remove a provision is recorded separately from any later change in the bill.

Congress doesn’t use this repository. We use Git to preserve our own record of the evidence, and the board to make that record easier to explore.

## See the app

**Watch a six-second bill replay.** As you move from July 22 to September 14, the board shows H.R. 8800 going from House passage to Senate review.

[![Play the Flock Congress demo: H.R. 8800 follows the highlighted path from House passage to Senate review.](docs/promo/bill-replay-cover.jpg)](docs/promo/bill-replay.mp4)

[Watch the demo (MP4).](docs/promo/bill-replay.mp4)

**Find the amendment.** On July 22, the amendment icon beside H.R. 8800 and Section 219 at the House node opens Rep. Anna Paulina Luna’s two amendments.

![July 22 replay highlighting the House node and the amendment icon beside H.R. 8800 and Section 219.](docs/promo/luna-amendment-node.png)

**Read what changed.** The panel explains that amendment 319 replaced the fixed 2030 reporting cutoff and amendment 320 removed some, but not all, references to integration. It links to the amendments and the House-passed text.

![Luna’s amendment panel shows the sponsor, what changed in amendments 319 and 320, and links to the official records.](docs/promo/luna-amendment-panel.png)

## Try it: follow one change

- **Rep. Anna Paulina Luna · July 22 · change appears in the House-passed text.** Amendment 319 replaced a 2030 cutoff for annual reporting with a requirement that lasts while an executive agent is designated. The fixed end date went away; annual reporting remained. [Amendment 319](https://www.govinfo.gov/content/pkg/CRPT-119hrpt755/html/CRPT-119hrpt755.htm#:~:text=319.%20Luna%20(FL)) · [House-passed §219(e)](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=there%20is%20no%20longer%20an%20executive%20agent).
- **Rep. Anna Paulina Luna · July 22 · change appears in the House-passed text.** Amendment 320 removed selected mentions of integration. The House-passed text still refers to potential integration into U.S. systems in §219(a)(1). [Amendment 320](https://www.govinfo.gov/content/pkg/CRPT-119hrpt755/html/CRPT-119hrpt755.htm#:~:text=320.%20Luna%20(FL)) · [House-passed §219(a)(1)](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=for%20potential%20integration).
- **Senate signatories · requested removal · Nov. 10.** Their letter asks House and Senate negotiators to exclude House §219, Senate §1217, and proposed Senate amendment §618. The request is not a vote, deletion or outcome. [Signed letter](https://www.vanhollen.senate.gov/imo/media/doc/leadership_ndaa_israel_provisions_letter.pdf).

## Read the board

- Use **Act** to choose the defense authorization act, the intelligence authorization act, or both. Use the bill checkboxes to show or hide individual bills.
- Scrub the solid timeline or use the arrows to see what happened on the record. Click a bill, section, draft, amendment, signed letter, or vote for its context and sources. The graduation cap opens the guide to reading bill citations.
- Use **Forecasts for:** to explore possible next steps on the dotted timeline. The standalone defense-bill forecast shows the overlap in the estimated House and Senate vote windows. Overlap does not mean either vote is scheduled or either chamber must go first.
- In the combined-package scenarios, the purple H.R. 2913 sticker represents a possible transfer of defense wording into a temporary funding bill. It stays at negotiations. The separate vote marker shows which chamber goes first in that scenario. Neither marker is a recorded event.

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
