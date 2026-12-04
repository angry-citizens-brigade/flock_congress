# Flock Congress

A private Activate pilot that tracks what Congress proposed, what changed in public bill text, and who is on the record. The software-team interface is a metaphor: lawmakers do not use or author commits in this repository.

## Open the tracker

The repository is currently private. Once you have clone access, you can run the tracker with Git and Python 3.9 or newer. No package install, database or API key is required.

```sh
git clone https://github.com/angry-citizens-brigade/flock_congress.git
cd flock_congress
python3 scripts/build_site.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [Track bills and provisions](http://127.0.0.1:8000/explorer.html) after starting the server. A push to GitHub does not publish the site. For testing and hosting instructions, see [AGENTS.md](AGENTS.md).

## Read the board

- Use **Act** to choose the defense authorization act, the intelligence authorization act, or both. Use the bill checkboxes to show or hide individual bills.
- Scrub the solid timeline or use the arrows to see what happened on the record. Click a bill, section, draft, amendment, signed letter, or vote for its context and sources. The graduation cap opens the guide to reading bill citations.
- Use **Forecasts for:** to explore possible next steps on the dotted timeline. The standalone defense-bill forecast shows the overlap in the estimated House and Senate vote windows. Overlap does not mean either vote is scheduled or either chamber must go first.
- In the combined-package scenarios, the purple H.R. 2913 sticker represents a possible transfer of defense wording into a temporary funding bill. It stays at negotiations. The separate vote marker shows which chamber goes first in that scenario. Neither marker is a recorded event.

## Watch Desk · FY2027 defense authorization

**Baseline, Dec. 3, 2026 (Pacific):** No public House–Senate compromise text or confirmed vote date for the compromise was found in the [House Armed Services bill hub](https://armedservices.house.gov/ndaa/fy27-ndaa-resources.htm) or [House floor document repository](https://docs.house.gov/floor/). This is not a finding about the contents of private drafts. Recheck the published text before calling either track resolved.

| Policy thread | Public appearances | What to verify next |
| --- | --- | --- |
| Defense technology cooperation | [House-passed H.R. 8800 §219](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=UNITED%20STATES%2DISRAEL%20DEFENSE%20TECHNOLOGY%20COOPERATION%20INITIATIVE); Senate committee-reported §1217, identified in the [Nov. 10 letter](https://www.vanhollen.senate.gov/imo/media/doc/leadership_ndaa_israel_provisions_letter.pdf#page=1). | Is comparable language in the compromise, possibly under a different section? Compare the designated official, eligible activities and reporting requirement. |
| Intelligence sharing | Proposed Senate amendment §618; related [standalone intelligence bill S. 4615 §622](https://www.govinfo.gov/content/pkg/BILLS-119s4615rs/html/BILLS-119s4615rs.htm). | Track both vehicles. Check for expanded counterterrorism sharing and the requirement to document a decision to materially limit sharing. Disappearance from one bill does not resolve the other. |

## First sourced lawmaker actions

- **Rep. Anna Paulina Luna · incorporated in the House version · July 22.** Amendment 319 replaced a 2030 cutoff for annual reporting with a requirement that lasts while an executive agent is designated. This removes a fixed sunset for reporting, not the reporting requirement itself. [Amendment 319](https://www.govinfo.gov/content/pkg/CRPT-119hrpt755/html/CRPT-119hrpt755.htm#:~:text=319.%20Luna%20(FL)) · [House-passed §219(e)](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=there%20is%20no%20longer%20an%20executive%20agent).
- **Rep. Anna Paulina Luna · incorporated in the House version · July 22.** Amendment 320 removed selected mentions of integration. The House-passed text still refers to potential integration into U.S. systems in §219(a)(1). Do not report that integration language disappeared. [Amendment 320](https://www.govinfo.gov/content/pkg/CRPT-119hrpt755/html/CRPT-119hrpt755.htm#:~:text=320.%20Luna%20(FL)) · [House-passed §219(a)(1)](https://www.govinfo.gov/content/pkg/BILLS-119hr8800eh/html/BILLS-119hr8800eh.htm#:~:text=for%20potential%20integration).
- **Senate signatories · requested removal · Nov. 10.** Their letter asks House and Senate negotiators to exclude House §219, Senate §1217, and proposed Senate amendment §618. The request is not a vote, deletion or outcome. [Signed letter](https://www.vanhollen.senate.gov/imo/media/doc/leadership_ndaa_israel_provisions_letter.pdf).

## Data rules for the pilot

- Preserve immutable official snapshots and exact source links in Git. Track a provision under a stable ID even when the bill or section number changes. Represent related, not necessarily identical, language explicitly.
- Record proposed, signed, incorporated, voted, and enacted separately. Unknown authorship stays unknown. Mere similarity flags a review, not a confirmed move.
- Build Neo4j and the member heatmaps from the same reviewed records. Count one documented action per lawmaker per event on its action date, not one per affected provision and not on import date. A blank square means no recorded activity in this tracker, not inactivity.
- Keep confirmed decisions, open questions, and forecasts distinct. An unknown official date remains unknown. Any rough estimate belongs in the forecast view with its condition and source, never in the recorded timeline.

## Reproduce or audit this project

See [AGENTS.md: setup, deployment and provenance](https://github.com/angry-citizens-brigade/flock_congress/blob/main/AGENTS.md) for a clean-machine runbook and the public rules for how statements, votes, edits and unknown authorship are recorded.
