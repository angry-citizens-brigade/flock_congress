"""Headless interaction tests; set FLOCK_CHROME to a Chromium executable if needed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import json
import re
from pathlib import Path
from shutil import copyfile, copytree, which
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from scripts.build_site import build

HERE = Path(__file__).resolve().parent
MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CHROME = (os.getenv("FLOCK_CHROME") or which("chromium") or which("google-chrome")
          or (MAC_CHROME if Path(MAC_CHROME).is_file() else None))


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@unittest.skipUnless(CHROME, "Chromium is not installed")
class BoardBrowserTests(unittest.TestCase):
    def test_dated_trails_and_badge_visibility_at_desktop_and_phone_widths(self):
        with TemporaryDirectory() as workspace:
            root = Path(workspace)
            for name in ("README.md", "AGENTS.md"):
                copyfile(HERE.parent / name, root / name)
            copytree(HERE.parent / "watch", root / "watch")
            build(root)
            dist = root / "dist"
            (dist / "current-explorer.html").write_bytes((dist / "explorer.html").read_bytes())
            data_path = root / "watch/data.json"
            data = json.loads(data_path.read_text())
            vote = next(row for row in data["events"] if row["id"] == "senate-2913-cloture")
            if previous := vote.get("priorSchedule"):
                vote.pop("timeEastern", None)
                vote.update(previous)
                # This fixture reconstructs the board before the Dec. 7 postponement
                # and before the release and committee meeting it tests separately below.
                later_updates = {"senate-2913-rescheduled", "iran-house-cutoff-draft", "ndaa-11244-published", "ndaa-11244-rules", "house-funding-substitute-1520"}
                later_updates.update(row["id"] for row in data["events"] if row["lane"] == "organ")
                data["events"] = [row for row in data["events"] if row["id"] not in later_updates]
                data["replay"] = [step for step in data["replay"] if not
                                  ({vote["id"]} | later_updates).intersection(step["records"])]
                for row in data["next"]:
                    if "forecast" in row:
                        forecast = row["forecast"]
                        row.update(forecast.pop("priorSummary", {}))
                        forecast.pop("active", None)
                data_path.write_text(json.dumps(data))
                build(root)
            (dist / "forecast-current.html").write_text("""<!doctype html><meta charset="utf-8"><body data-result="pending">
            <iframe src="current-explorer.html?acts=Ukraine&replay=senate-2913-cloture" width="1200" height="900"></iframe>
            <script>
            const frame = document.querySelector('iframe');
            frame.onload = () => {
                try {
                    const doc = frame.contentDocument;
                    const picker = doc.querySelector('#forecast-select');
                    const selected = picker.selectedOptions[0];
                    const exposed = [...picker.options].some(o => o.dataset.kind === 'forecast');
                    const badge = doc.querySelector('.approval-flow [data-board-mark-id="event:senate-2913-cloture"] .ukraine-badge-label');
                    doc.querySelector('#replay-day-entity').click();
                    const panelLabel = [...doc.querySelectorAll('#replay-day-entity-list .ukraine-badge-label')]
                        .find(el => el.textContent === 'Vote postponed');
                    const fits = el => el && el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1;
                    if (!fits(badge) || !fits(panelLabel) || badge.textContent !== 'Vote postponed') {
                        throw new Error('postponement label overflows the graph or activity pane');
                    }
                    const group = doc.querySelector('#forecast-choice');
                    const bounds = group.getBoundingClientRect();
                    if (bounds.right > doc.documentElement.clientWidth + 1 ||
                        picker.getBoundingClientRect().right > bounds.right + 1) throw new Error('timeline controls overflow');
                    if (exposed || !selected.textContent.includes('Procedural vote postponed') ||
                        selected.dataset.kind !== 'recorded' ||
                        doc.querySelector('.replay-package-scheduled')) throw new Error('wrong replay state: '+selected.textContent);
                    const stamp = doc.querySelector('[data-carrier-label="Organ"] [data-icon="frankenstein"]');
                    const comp = doc.querySelector('[data-published-carrier="hr11244"]');
                    const ndaa = doc.querySelector('#act-filter input[value="NDAA"]').closest('label');
                    const ndaaTitle = ndaa.querySelector('[data-carrier-label="H.R. 11244"]');
                    const lead = comp?.querySelector('.act-carrier-lead');
                    const iaa = lead?.nextElementSibling?.querySelector(':scope > li');
                    const nested = [...(iaa?.querySelectorAll(':scope > ul > li') ?? [])];
                    if (ndaa.firstElementChild?.nextElementSibling !== ndaaTitle ||
                        !ndaaTitle?.firstElementChild?.matches('[data-icon="frankenstein"]') ||
                        lead?.hidden !== false || lead.textContent !== 'This bill will likely be Frankensteined to be the carrier of text from the following act(s):' ||
                        !iaa?.querySelector(':scope > a')?.href.endsWith('#page=38') ||
                        iaa.querySelector(':scope > span')?.textContent !== 'via Division F of the House-published H.R. 11244 draft containing:' ||
                        iaa.querySelector(':scope > span')?.textContent.includes('%') ||
                        nested.length !== 2 || !nested[0].textContent.includes('§6612') ||
                        !nested[0].textContent.includes('100% included') || !nested[1].textContent.includes('§622') ||
                        !nested[1].textContent.includes('0% included') || comp.hasAttribute('data-carrier-forecast'))
                        throw new Error('H.R. 11244 needs a checkbox-adjacent stamp and nested, explicitly draft-scoped percentages');
                    const pentagonRow = [...doc.querySelectorAll('[data-carrier-forecast="Organ"] li')]
                        .find(row => row.textContent.includes('$2.3B in additional Pentagon funding'));
                    if (!pentagonRow?.textContent.includes('(in posted House draft)') ||
                        pentagonRow.hasAttribute('data-carrier-estimate') ||
                        !pentagonRow.querySelector('a')?.href.endsWith('#page=9'))
                        throw new Error('posted Pentagon funds must not render as a forecast');
                    const tone=frame.contentWindow.getComputedStyle(stamp);
                    if (tone.backgroundColor !== 'rgb(237, 98, 90)' || tone.width !== tone.height ||
                        parseFloat(tone.width) < parseFloat(tone.fontSize)*1.5 || tone.borderRadius !== '0px') {
                        throw new Error('carrier stamp should be a larger red square');
                    }
                    for(const carrier of doc.querySelectorAll('[data-carrier-forecast]')){
                        const lead = carrier.querySelector('.act-carrier-lead');
                        if (lead?.textContent !== 'This bill will likely be Frankensteined to be the carrier of text from the following act(s):' ||
                            lead.nextElementSibling?.tagName !== 'UL') throw new Error('missing Frankenstein bill lead-in');
                        const rows=[...carrier.querySelectorAll('li')].map(row=>row.textContent);
                        const odds=rows.slice(2).map(row=>row.match(/[(]([0-9]+)% chance of having some of its text wrapped in[)]/)?.[1]).filter(Boolean).map(Number);
                        if(!rows[0].includes('(NDAA)') || !rows[1].includes('(IAA)') ||
                            odds.some((value,i)=>i>0&&value>odds[i-1])) throw new Error('carrier list priority is incorrect');
                    }
                    const fundingLinks=[...doc.querySelectorAll('.act-funding-highlight')];
                    if(fundingLinks.length!==2 || !fundingLinks.every(link=>link.textContent==='Extending government funding' &&
                        frame.contentWindow.getComputedStyle(link).backgroundColor===tone.backgroundColor))
                        throw new Error('funding links must share the Frankenstein red highlight');
                    const checkboxes = [...doc.querySelectorAll('#act-filter input')];
                    if (checkboxes.map(x=>x.value).join(',') !== 'NDAA,IAA,Organ,Ukraine' ||
                        !doc.querySelector('[data-carrier-forecast="Organ"]').textContent.includes('Extending government funding (in posted draft):') ||
                        !doc.querySelector('[data-carrier-forecast="Ukraine"]').textContent.includes('Extending government funding (45% chance of having some of its text wrapped in):') ||
                        [...doc.querySelectorAll('[data-icon]')].some(icon=>!icon.title) ||
                        !doc.querySelector('.board-key-action[data-event="lex-frankenstein"]')) throw new Error('carrier menu or icon definitions missing');
                    const verifyStamp = icon => {
                        const css = frame.contentWindow.getComputedStyle(icon);
                        return css.backgroundColor === 'rgb(237, 98, 90)' && css.borderRadius === '0px' && css.width === css.height;
                    };
                    if (![...doc.querySelectorAll('[data-icon="frankenstein"]')].every(verifyStamp))
                        throw new Error('Frankenstein icon does not use the shared red square');
                    doc.querySelector('.board-key-action[data-event="lex-frankenstein"]').click();
                    if (doc.querySelector('#inspector h2')?.textContent !== 'Frankenstein bill') throw new Error('metaphor definition did not open');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    doc.querySelector('input[value="NDAA"]').click();
                    doc.querySelector('input[value="Organ"]').click();
                    const carrierNames = [...doc.querySelectorAll('#act-filter summary .act-summary-name')]
                        .filter(label=>{const icon=label.querySelector('[data-icon="frankenstein"]');return icon&&verifyStamp(icon);})
                        .map(label=>label.textContent);
                    if (carrierNames.join(',') !== 'NDAA,Organ,Ukraine')
                        throw new Error('closed Act menu must mark all selected carriers: '+carrierNames);
                    const upcoming = [...picker.options].filter(o => ['scheduled','forecast'].includes(o.dataset.kind));
                    const senate = upcoming.find(o=>o.textContent.includes('H.R. 2913'));
                    const house = upcoming.find(o=>o.textContent.includes('H.R. 11244'));
                    if (upcoming.length !== 2 || !senate?.textContent.includes('11:45 a.m.') || !house ||
                        upcoming.some(o=>o.dataset.kind !== 'scheduled')) throw new Error('wrong Dec. 9 schedule: '+upcoming.map(o=>o.textContent));
                    picker.value = senate.value;
                    picker.dispatchEvent(new Event('change'));
                    const voteCard = doc.querySelector('.approval-flow [data-board-mark-id="funding:vehicle"]');
                    if (voteCard?.dataset.boardNode !== 'senate-floor-access' ||
                        !voteCard.textContent.includes('not on bill passage')) throw new Error('Senate vote moved past its gate');
                    picker.value = house.value;
                    picker.dispatchEvent(new Event('change'));
                    const meeting = doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-rules"]');
                    if (!meeting || meeting.dataset.boardNode !== 'house-floor-access' ||
                        !meeting.textContent.includes('Rules meeting')) throw new Error('Rules meeting is missing from its gate');
                    const posted = [...picker.options].find(o => o.textContent.includes('House publishes FY2027 NDAA draft as H.R. 11244'));
                    if (!posted || posted.dataset.kind !== 'recorded') throw new Error('missing NDAA publication stop');
                    picker.value = posted.value;
                    picker.dispatchEvent(new Event('change'));
                    let publication = doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-published"]');
                    const funding = doc.querySelector('.approval-flow [data-board-mark-id="event:house-funding-substitute-1520"]');
                    if (!publication?.textContent.includes('House draft') || publication.dataset.boardNode !== 'agreed-text' || !publication.querySelector('.bill-watch-flag') ||
                        !funding || funding.dataset.boardNode !== 'house-edits' ||
                        publication.dataset.documentCode === funding.dataset.documentCode ||
                        doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-rules"]')) {
                        throw new Error('funding, NDAA publication, and the scheduled meeting must stay separate');
                    }
                    const card = doc.querySelector('#replay-day-entity-list [data-activity="ndaa-11244-published"] .board-day-reason');
                    if (!card?.textContent.includes('starts sharing a new kind of intelligence report') ||
                        !card.textContent.includes('48 hours'))
                        throw new Error('NDAA activity summary should explain when notice is and is not required');
                    const filter=doc.querySelector('[data-bill-act-group="NDAA"] input[aria-label="Show H.R. 11244 on the board"]');
                    const older=doc.querySelector('.approval-flow [data-board-mark-id="bill:house"]');
                    if (!filter?.checked || filter.closest('.board-key-bill').hidden || !older ||
                        doc.querySelectorAll('input[aria-label="Show H.R. 11244 on the board"]').length!==1) throw new Error('missing independent H.R. 11244 filter');
                    filter.click();
                    if (!publication.classList.contains('bill-filtered') || older.classList.contains('bill-filtered'))
                        throw new Error('H.R. 11244 filter also affects an older bill or does not hide its own');
                    picker.value = house.value;
                    picker.dispatchEvent(new Event('change'));
                    if (!doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-rules"].bill-filtered'))
                        throw new Error('H.R. 11244 filter does not carry over to the scheduled meeting');
                    picker.value = posted.value;
                    picker.dispatchEvent(new Event('change'));
                    filter.click();
                    publication = doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-published"]');
                    if (publication.classList.contains('bill-filtered'))
                        throw new Error('H.R. 11244 publication did not return when rechecked');
                    const watchBox=doc.querySelector('#board-watch-visible');
                    const eyes=publication.querySelector('.bill-watch-flag');
                    const win=frame.contentWindow;
                    const oldDate=picker.value;
                    if (!watchBox?.checked || watchBox.parentElement.nextElementSibling?.textContent!=='Bill filters' ||
                        win.getComputedStyle(eyes).visibility!=='visible') throw new Error('graph eyes control not enabled by default');
                    watchBox.click();
                    if (win.getComputedStyle(eyes).visibility!=='hidden' ||
                        win.getComputedStyle(publication).visibility!=='visible' || picker.value!==oldDate)
                        throw new Error('hiding watch eyes affected the badge or date');
                    watchBox.click();
                    if (win.getComputedStyle(eyes).visibility!=='visible') throw new Error('watch eyes did not restore');
                    const selectReplay = name => {
                        const option = [...picker.options].find(o=>o.textContent.includes(name));
                        if (!option) throw new Error('missing House committee replay: '+name);
                        picker.value=option.value;
                        picker.dispatchEvent(new Event('change'));
                    };
                    const mark = id => doc.querySelector('.approval-flow [data-board-mark-id="'+id+'"]');
                    const iaaToggle=doc.querySelector('#act-filter input[value="IAA"]');
                    if (!iaaToggle.checked) iaaToggle.click();
                    selectReplay('Senate Intelligence Committee votes 14–3');
                    const senateIntelligence=mark('bill:intel'), senateOrgan=mark('bill:organ');
                    const unattached=doc.querySelector('#flow-unattached-draft');
                    const senateCommittee=doc.querySelector('#flow-senate-committee');
                    const pole=senateCommittee.querySelector('.board-badge-pole');
                    if (senateIntelligence?.dataset.boardNode!=='senate-committee' ||
                        senateOrgan?.dataset.boardNode!=='senate-committee' ||
                        senateIntelligence.offsetLeft!==senateOrgan.offsetLeft ||
                        senateOrgan.offsetTop>=senateIntelligence.offsetTop ||
                        senateOrgan.offsetTop<unattached.offsetTop+unattached.offsetHeight ||
                        !pole || Math.abs(senateCommittee.offsetTop-pole.offsetHeight-senateOrgan.offsetTop-senateOrgan.offsetHeight/2)>3 ||
                        pole.offsetHeight>68) throw new Error('May 20 Senate committee badges must stack on one short shared pole below the unrelated card');
                    const discharge = doc.querySelector('#flow-house-discharge');
                    const committee = doc.querySelector('#flow-house-committee');
                    selectReplay('Ukraine Support Act referred to nine House');
                    for (const act of ['organ','ukraine']) {
                        const chip=mark('bill:'+act);
                        if (chip?.dataset.boardNode!=='house-committee' ||
                            chip.offsetTop < discharge.offsetTop+discharge.offsetHeight ||
                            chip.offsetTop+chip.offsetHeight>committee.offsetTop) throw new Error(act+' badge strays onto discharge lane');
                    }
                    selectReplay('committee votes 46–1 to recommend H.R. 1520');
                    const organChip=mark('bill:organ'), organMarkup=mark('event:organ-house-markup');
                    const reportWireLabel=doc.querySelector('[data-edge-code="2A.1"]');
                    if (organChip?.dataset.boardNode!=='house-committee' || organMarkup?.dataset.edgeDock!=='2A.1' ||
                        organMarkup.offsetTop<reportWireLabel.offsetTop+reportWireLabel.offsetHeight ||
                        !organMarkup.querySelector('[data-committee-hold][data-icon="committee-hold"]') ||
                        doc.querySelector('path[data-code="2A.1"].replay-trail') ||
                        doc.querySelector('path[data-code="2B.1"].replay-trail')) throw new Error('Organ markup must wait at the committee exit without moving the bill');
                    organMarkup.click();
                    const explanation = doc.querySelector('#inspector .committee-hold-prefix');
                    if (!explanation || !explanation.parentElement.textContent.includes('44 days') ||
                        !explanation.parentElement.textContent.includes('passed it 11 days later') ||
                        !doc.querySelector('.board-key-action [data-icon="committee-hold"]'))
                        throw new Error('The committee-vote pane and legend must explain what the report wait means');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    selectReplay('committee formally reports H.R. 1520');
                    if (mark('bill:organ')?.dataset.boardNode!=='house-floor-access' ||
                        !doc.querySelector('path[data-code="2A.1"].replay-trail') ||
                        mark('event:organ-house-markup')?.dataset.edgeDock!=='2A.1' ||
                        mark('event:organ-house-markup').querySelector('.committee-hold-hand'))
                        throw new Error('Formal report must release the hold but retain the committee vote');
                    for (const input of checkboxes.filter(input=>input.checked && input.value!=='Organ')) input.click();
                    for (const [name,node] of [['introduced in the House','draft'],['referred to House Energy','house-committee'],['passes H.R. 1520 by voice','house-pass-version'],
                        ['sends it to HELP','senate-committee'],['discharges HELP','senate'],['passes the amended H.R. 1520','senate-pass-version'],
                        ['receives the Senate amendment to H.R. 1520','house-edits']]) {
                        const option = [...picker.options].find(o=>o.dataset.actScope === "Organ" && o.textContent.includes(name));
                        if (!option) throw new Error('missing Organ history: '+name+' | '+[...picker.options].filter(o=>/1520|Organ|HELP/.test(o.textContent)).map(o=>o.textContent).slice(-20).join('; '));
                        picker.value=option.value;
                        picker.dispatchEvent(new Event('change'));
                        const chip=doc.querySelector('.approval-flow [data-board-mark-id="bill:organ"]');
                        if (chip?.dataset.boardNode!==node) throw new Error('incorrect Organ graph stop: '+name);
                        if (name==='passes H.R. 1520 by voice') {
                            const badge=doc.querySelector('.approval-flow [data-board-mark-id="event:organ-house-passed"]');
                            const gate=doc.querySelector('.approval-flow [data-edge-code="4H.1"]');
                            const axis=Number(badge?.dataset.gateAxisY);
                            if (badge?.dataset.edgeDock!=='4H.1' || !badge.hasAttribute('data-connector-marker') ||
                                !badge.getAttribute('aria-label').includes('voice vote') ||
                                Math.abs(badge.offsetLeft+badge.offsetWidth/2-gate.offsetLeft-gate.offsetWidth/2)>1 ||
                                Math.abs(badge.offsetTop-axis-(axis-gate.offsetTop-gate.offsetHeight))>1 ||
                                chip.offsetLeft!==doc.querySelector('#flow-house-pass-version').offsetLeft) {
                                throw new Error('Organ vote and bill do not use the House passage gate');
                            }
                        }
                        const houseVote=doc.querySelector('.approval-flow [data-board-mark-id="event:organ-house-passed"]');
                        if ((name==='introduced in the House'||name==='referred to House Energy') && houseVote) {
                            throw new Error('Organ gate badge leaked onto a pre-vote replay stop');
                        }
                        if (name==='sends it to HELP' && (houseVote?.dataset.edgeDock!=='4H.1' ||
                            doc.querySelector('#replay-day-entity-count').textContent!=='1' ||
                            houseVote.classList.contains('board-on-selected-date'))) {
                            throw new Error('Organ voice vote did not stay at the gate as earlier activity during Senate receipt');
                        }
                        if (name==='discharges HELP' && (doc.querySelector('.decision-wire[data-code="2S.1"].replay-trail') ||
                            !doc.querySelector('.decision-wire[data-code="2S.2"].replay-trail'))) throw new Error('wrong Senate committee exit');
                    }
                    picker.value=[...picker.options].find(o=>o.textContent.includes('House posts proposed funding text')).value;
                    picker.dispatchEvent(new Event('change'));
                    const fundingBadge=doc.querySelector('.approval-flow [data-board-mark-id="event:house-funding-substitute-1520"]');
                    if (!verifyStamp(fundingBadge.querySelector('[data-icon="frankenstein"]')))
                        throw new Error('the on-graph funding badge is missing the red square');
                    const organBill=doc.querySelector('.approval-flow [data-board-mark-id="bill:organ"]');
                    const fundingEye=fundingBadge.querySelector('.bill-watch-flag');
                    if (!organBill || !fundingEye || fundingBadge.offsetLeft<organBill.offsetLeft+organBill.offsetWidth ||
                        Math.abs(fundingBadge.offsetTop+fundingBadge.offsetHeight/2-organBill.offsetTop-organBill.offsetHeight/2)>1)
                        throw new Error('Organ funding draft must sit immediately to the right of the live bill with watch eyes');
                    watchBox.click();
                    if (win.getComputedStyle(fundingEye).visibility!=='hidden') throw new Error('funding eyes ignore the watch switch');
                    watchBox.click();
                    fundingBadge.click();
                    if (doc.querySelectorAll('#inspector .change-trail [data-history-record]').length!==13 ||
                        fundingBadge.querySelector('[data-icon="frankenstein"]')?.title.includes('does not confirm')!==true)
                        throw new Error('missing Organ history or funding icon');
                    document.body.dataset.result = 'pass';
                } catch (err) { document.body.dataset.result = 'fail'; document.body.dataset.error = err.message; }
            };
            </script>""")
            copyfile(HERE / "browser/board-badges.html", dist / "board-badges.html")
            explorer = dist / "explorer.html"
            # Freeze the fixture, not the app: real forecasts expire as time passes.
            fixture_clock = '''<script>
              const RealDate = Date;
              let fixtureNow = RealDate.parse('2026-12-07T12:00:00Z');
              window.setFixtureDay = day => { fixtureNow = RealDate.parse(day + 'T12:00:00Z'); };
              window.Date = class extends RealDate {
                constructor(...args) { super(...(args.length ? args : [fixtureNow])); }
                static now() { return fixtureNow; }
              };
            </script>'''
            explorer.write_text(explorer.read_text().replace("<main id=\"timeline\">", fixture_clock + '<main id="timeline">'))
            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=dist)) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([
                        CHROME, "--headless", "--disable-gpu", "--no-first-run",
                        "--force-prefers-reduced-motion", "--virtual-time-budget=8000",
                        "--user-data-dir=" + str(root / "chrome-current"), "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/forecast-current.html",
                    ], capture_output=True, text=True, timeout=45, check=True)
                    current_body = re.search(r"<body[^>]*>", result.stdout)
                    self.assertIn('data-result="pass"', current_body.group() if current_body else result.stdout)
                    for query, motion_flags in (("", ["--force-prefers-reduced-motion"]), ("?motion", [])):
                        with self.subTest(motion=bool(query)):
                            result = subprocess.run([
                                CHROME, "--headless", "--disable-gpu", "--no-first-run",
                                *motion_flags, "--virtual-time-budget=8000",
                                "--user-data-dir=" + str(Path(workspace) / ("chrome-motion" if query else "chrome-reduced")), "--dump-dom",
                                f"http://127.0.0.1:{server.server_port}/board-badges.html{query}",
                            ], capture_output=True, text=True, timeout=45, check=True)
                            body = re.search(r"<body[^>]*>", result.stdout)
                            result_line = body.group() if body else result.stdout[-500:] + result.stderr
                            if not query:
                                self.assertIn('data-expired-link="pass"', result_line)
                            for width in (1200, 390, 320):
                                self.assertIn(f'data-result-{width}="pass"', result_line)
                finally:
                    server.shutdown()
                    thread.join()
