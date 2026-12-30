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
from threading import Event, Thread
import unittest

from scripts.build_site import build
from scripts.qa_browser_flags import analytics_browser_flags

HERE = Path(__file__).resolve().parent
MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CHROME = (os.getenv("FLOCK_CHROME") or which("chromium") or which("google-chrome")
          or (MAC_CHROME if Path(MAC_CHROME).is_file() else None))


def build_board_fixture(root, *, include_alert=False):
    build(root)
    if not include_alert:
        for entry in ("index.html", "explorer.html"):
            html = root / "dist" / entry
            page = re.sub(r'<script src="acb-red-alert\.js(?:\?v=[a-f0-9]+)?" defer></script>\n?', "", html.read_text())
            html.write_text(page)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@unittest.skipUnless(CHROME, "Chromium is not installed")
class BoardBrowserTests(unittest.TestCase):
    def test_archive_ab_comparison(self):
        for reduced in (True, False):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture("archive-ab-compare.html", real_paint=True, reduced_motion=reduced)

    def test_state_budget_oversight_and_actor_red_cards(self):
        self.check_custody_fixture("state-budget-hearings.html", real_paint=True)

    def test_shared_civic_actions_header_and_mobile_board(self):
        self.check_custody_fixture("civic-actions.html", real_paint=True)

    def test_property_share_canonical_url_desktop_and_phone(self):
        self.check_custody_fixture("property-share.html", real_paint=True)

    def test_red_alert_on_actual_board_desktop_and_phone(self):
        self.check_custody_fixture("red-alert.html", real_paint=True, include_changelog=True)

    def test_footer_cue_tracks_hidden_text_at_phone_and_desktop_widths(self):
        self.check_custody_fixture("footer-scroll-cue.html", fixed_now="2026-12-17T19:50:00Z")

    def test_searches_only_current_board_badges(self):
        for reduced in (True, False):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture(
                    "board-badge-search.html", fixed_now="2026-12-17T05:00:00Z",
                    reduced_motion=reduced,
                )

    def test_future_date_labels_and_menu_only_schedule_notices(self):
        self.check_custody_fixture("timeline-activity-notices.html", fixed_now="2026-12-18T07:00:00Z")

    def test_yearend_chamber_notices_and_retired_carriers(self):
        self.check_custody_fixture("yearend-notices.html", fixed_now="2026-12-23T18:00:00Z")

    def test_rogers_public_statement_attention_markers(self):
        self.check_custody_fixture("rogers-recall-statement.html", fixed_now="2026-12-23T18:00:00Z")

    def test_release_log_modal_desktop_and_phone(self):
        self.check_custody_fixture("release-log.html", fixed_now="2026-12-21T05:00:00Z",
                                   reduced_motion=False, include_changelog=True)

    def test_desktop_legend_scrollbar_clears_the_labels(self):
        self.check_custody_fixture("legend-scrollbar-clearance.html", fixed_now="2026-12-21T07:20:00Z",
                                   reduced_motion=False, real_paint=True)

    def test_crow_floor_access_votes_and_conditional_s1353_notice(self):
        self.check_custody_fixture("crow-rules-and-s1353-notice.html", fixed_now="2026-12-19T18:00:00Z")

    def test_s1353_proposal_dispositions_match_the_replay_navigation(self):
        self.check_custody_fixture("custody-s1353-proposal-disposition.html",
                                   fixed_now="2026-12-21T05:00:00Z", reduced_motion=False,
                                   real_paint=True)

    def test_dec22_new_records_across_actual_root_navigation(self):
        for reduced in (True, False):
            self.check_custody_fixture("custody-dec22-staging.html", fixed_now="2026-12-22T19:00:00Z",
                                       reduced_motion=reduced, real_paint=True)

    def test_s1353_concurrence_keeps_house_text_and_does_not_invent_presentment(self):
        self.check_custody_fixture("custody-s1353-concurrence.html", fixed_now="2026-12-20T17:00:00Z")

    def test_s1353_policy_flag_follows_verified_presentment_and_law(self):
        def synthetic_handoffs(data):
            # Test-only evidence. No fictional action is added to the public board.
            for key, date, before, after, kind, title in [
                ("signed", "2026-12-24", "pr", "law", "outcome", "Test signature"),
            ]:
                eid = "fia-s1353-fixture-" + key
                data["events"].append({
                    "id": eid, "lane": "s1353", "date": date, "title": title,
                    "track": "S. 1353", "actor": "Test only", "status": "Test only",
                    "fact": title, "why": title, "means": title, "terms": [],
                    "sharedActs": ["Memorial"], "custodyActColor": "FIA",
                    "boardMarker": {"billKey": "s1353", "code": "S. 1353", "icon": "procedure", "label": title},
                    "processLink": {"nodes": ["enrolled"], "edges": [], "caption": title, "explanation": title},
                    "custodyRoute": {"billKey": "s1353", "from": before, "to": after, "kind": kind, "label": title},
                    "sources": []
                })
                data["replay"].append({"records": [eid], "label": title})
        self.check_custody_fixture("custody-s1353-policy-carry.html", mutate_data=synthetic_handoffs,
                                   fixed_now="2026-12-25T20:00:00Z", real_paint=True)

    def test_conduct_marks_are_red_and_source_linked(self):
        self.check_custody_fixture("conduct-markers.html", fixed_now="2026-12-21T05:00:00Z")

    def test_custody_board_organ_replay_at_desktop_and_phone_widths(self):
        self.check_custody_fixture("custody.html", real_paint=True)

    def test_custody_organ_funding_negotiations_and_party_totals(self):
        self.check_custody_fixture("custody-organ-funding.html", fixed_now="2026-12-18T09:00:00Z")

    def test_custody_manual_zoom_gives_overflowing_trains_extra_room(self):
        self.check_custody_fixture("custody-overflow-zoom.html", fixed_now="2026-12-18T15:40:00Z")

    def test_custody_public_draft_stays_neutral_then_arcs_to_organ(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture("custody-draft-flight.html", fixed_now="2026-12-18T15:40:00Z",
                                           reduced_motion=reduced)

    def test_custody_iran_evidence_badges_show_sources_and_uncertainty(self):
        self.check_custody_fixture("custody-iran-evidence.html", fixed_now="2026-12-18T15:40:00Z",
            before_scripts="window.addEventListener('error',e=>document.documentElement.dataset.error=e.message);")

    def test_custody_public_speech_is_context_not_custody(self):
        self.check_custody_fixture("custody-public-speech.html", fixed_now="2026-12-15T23:45:00Z", before_scripts="window.addEventListener('error',e=>document.documentElement.dataset.error=e.message+' at '+e.lineno);")

    def test_custody_floor_debate_distinguishes_procedure_and_speaker_turns(self):
        def inject_test_turns(data):
            e = next(e for e in data["events"] if e["id"] == "ndaa-11244-fast-track-debate-dec16")
            e["debateTurns"] = {"status": "verified", "turns": [
                {"speaker": "Test Speaker A", "personId": "rogers", "source": "https://example.org/turn/1",
                 "israelSupport": {"amount": 20, "period": "test cycle", "source": "https://example.org/support"}},
                {"speaker": "Test Speaker B", "source": "https://example.org/turn/2",
                 "israelSupport": {"amount": 0, "period": "test cycle", "source": "https://example.org/support-zero"}},
                {"speaker": "Test Speaker A", "personId": "rogers", "source": "https://example.org/turn/3"},
            ]}
        for variant, mutator in (("pending", None), ("verified", inject_test_turns)):
            with self.subTest(variant=variant):
                self.check_custody_fixture("custody-floor-debate.html", mutator, fixed_now="2026-12-16T19:00:00Z",
                                           before_scripts="window.testDebateFixture='"+variant+"';window.addEventListener('error',e=>document.documentElement.dataset.error=e.message+' at '+e.lineno);")

    def test_custody_shows_same_day_agenda_on_fresh_load(self):
        self.check_custody_fixture("custody-today-agenda.html", fixed_now="2026-12-15T21:00:00Z")

    def test_same_day_dropdown_is_a_reversible_trajectory(self):
        self.check_custody_fixture("custody-menu-trajectory.html", fixed_now="2026-12-20T05:00:00Z",
                                   reduced_motion=False, real_paint=True)

    def test_custody_rewind_does_not_detach_the_defense_badge_tail(self):
        self.check_custody_fixture("custody-rewind-tail.html", fixed_now="2026-12-21T05:00:00Z",
                                   reduced_motion=False, real_paint=True)

    def test_desktop_startup_uses_the_manual_fit_overview(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture(
                    "custody-desktop-start-fit.html", fixed_now="2026-12-20T23:30:00Z",
                    reduced_motion=reduced,
                )

    def test_custody_mobile_jump_pans_then_zooms_to_recorded_action(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture("custody-mobile-jump.html", fixed_now="2026-12-15T21:00:00Z",
                                           reduced_motion=reduced)

    def test_new_activity_menu_aligns_phone_badges_at_board_edge(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture(
                    "activity-menu-landing.html", fixed_now="2026-12-15T21:00:00Z",
                    reduced_motion=reduced)

    def test_defense_timing(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture(
                    "defense-timing.html", fixed_now="2026-12-15T15:00:00Z", reduced_motion=reduced)

    def test_phone_board_leaves_room_for_timeline_navigation(self):
        for reduced_motion in (True, False):
            with self.subTest(reduced_motion=reduced_motion):
                self.check_custody_fixture("phone-board-height.html", fixed_now="2026-12-15T21:00:00Z",
                                           reduced_motion=reduced_motion)

    def test_mobile_load_intro(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture("mobile-load-intro.html", fixed_now="2026-12-15T21:00:00Z",
                                           reduced_motion=reduced)

    def test_smartphone_toolkit_layout(self):
        self.check_custody_fixture("smartphone-toolkit.html", fixed_now="2026-12-15T21:00:00Z")

    def test_act_filter_updates_both_date_menus_board_and_replay(self):
        self.check_custody_fixture("act-filter-timeline.html", fixed_now="2026-12-17T04:00:00Z")

    def test_mobile_plain_date_picker(self):
        for reduced in (False, True):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture(
                    "mobile-plain-date-picker.html", fixed_now="2026-12-15T15:00:00Z", reduced_motion=reduced)

    def test_custody_mobile_fit_target_has_room(self):
        self.check_custody_fixture("custody-fit-target.html", fixed_now="2026-12-14T23:00:00Z")

    def test_custody_mobile_autofocus_prefers_action_over_shared_evidence(self):
        startup_rect = '''if(new URLSearchParams(location.search).has('fixtureColdStartRect')){
          const measure=HTMLElement.prototype.getBoundingClientRect;
          const layout=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'offsetWidth');
          let reads=0;
          Object.defineProperty(HTMLElement.prototype,'offsetWidth',{...layout,get(){
            const size=layout.get.call(this);
            if(this.matches('.custody-enacted')&&++reads<=2)
              return size*4;
            return size;
          }});
          HTMLElement.prototype.getBoundingClientRect=function(){
            const rect=measure.call(this);
            const camera=this.closest('.custody-canvas');
            if(this.matches('.custody-enacted') && Number(camera?.style.zoom)<.35){
              return {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,
                height:rect.height,width:rect.width*4};
            }
            return rect;
          };
        }'''
        self.check_custody_fixture("custody-latest-action.html", fixed_now="2026-12-14T23:00:00Z",
                                   before_scripts=startup_rect)

    def test_replay_alert_tracks_one_overflow_and_recovers_the_exact_root_action(self):
        inject_targets = r"""
          let api;
          Object.defineProperty(window,'FlockCustody',{configurable:true,get(){return api;},set(value){
            api=value;
            const mount=api.mount;
            api.mount=(opts)=>{
              const board=mount(opts);
              board.activityTargets=(ids)=>{
                const mode=window.replayAlertTestMode;
                if(!mode||!ids.has('organ-stopgap-signed')&&mode!=='both-off')return [];
                const view=board.activityView(),rect=view.getBoundingClientRect(),doc=document.documentElement;
                const left=Math.max(0,rect.left+view.clientLeft),top=Math.max(0,rect.top+view.clientTop);
                const right=Math.min(doc.clientWidth,rect.left+view.clientLeft+view.clientWidth);
                const bottom=Math.min(doc.clientHeight,rect.top+view.clientTop+view.clientHeight);
                const box=(x,y)=>({left:x,right:x+40,top:y,bottom:y+20,width:40,height:20});
                const x=left+35,y=Math.min(top+125,bottom-25);
                const off=box(x-3000,y),on=box(x,y);
                const edges={left:box(left-5,y),right:box(right-35,y),top:box(x,top-5),bottom:box(x,bottom-15),fraction:box(left-.4,y)};
                return (mode==='mixed'?[on,off]:[mode==='on'?on:edges[mode]??off]).map(b=>({getBoundingClientRect:()=>b}));
              };
              return board;
            };
          }});
        """
        for reduced in (True, False):
            with self.subTest(reduced_motion=reduced):
                self.check_custody_fixture('replay-alert-position.html', fixed_now='2026-12-15T06:00:00Z',
                                           before_scripts=inject_targets, reduced_motion=reduced)

    def test_phone_fit_ignores_hidden_shapes_and_clears_a_stale_offscreen_alert(self):
        self.check_custody_fixture("custody-mobile-fit-hotfix.html", fixed_now="2026-12-20T18:30:00Z")

    def test_phone_replay_fit_does_not_shrink_desktop(self):
        self.check_custody_fixture("custody-replay-responsive-fit.html", fixed_now="2026-12-20T20:00:00Z",
                                   reduced_motion=False)

    def test_dense_dec16_replay_never_collapses_the_board(self):
        self.check_custody_fixture("custody-dense-day-replay.html", fixed_now="2026-12-20T05:00:00Z",
                                   reduced_motion=False)

    def test_custody_offscreen_replay_frames_the_long_train(self):
        for reduced_motion in (True, False):
            with self.subTest(reduced_motion=reduced_motion):
                self.check_custody_fixture(
                    "custody-offscreen-replay.html", fixed_now="2026-12-15T06:00:00Z",
                    reduced_motion=reduced_motion,
                )

    def test_act_color_guide_multiple_bills_and_shared_carrier(self):
        def multi_bill_fixture(data):
            # Additional tracked bill, edition alias of an existing bill, and
            # citation-only candidate; none is added to the replay history.
            data["billColors"]["fixture-second-iaa"] = {
                "act": "IAA", "label": "S. 9999", "caption": "Fixture bill",
                "actGuide": {"role": "Second direct intelligence bill"},
            }
            data["billColors"]["fixture-intel-edition"] = {
                "act": "IAA", "label": "S.4615", "caption": "Fixture edition alias",
            }
            data["billColors"]["fixture-citation"] = {
                "act": "neutral", "label": "H.R. 9999", "caption": "Fixture citation",
                "actGuide": {"related": [{
                    "act": "IAA", "role": "Unverified relationship", "kind": "incorporated",
                    "record": "unverified-test-record",
                }]},
            }
        # Exercise the actual native disclosure and wait for Chromium paints.
        # Virtual-time DOM dumps can sample newly opened iframe details too early.
        self.check_custody_fixture("act-color-bill-guide.html", multi_bill_fixture,
                                   fixed_now="2026-12-15T16:00:00Z")

    def test_custody_iran_resolution_has_verified_senate_referral(self):
        self.check_custody_fixture("custody-iran-referral.html")

    def test_custody_s1353_preserves_memorial_history_and_exact_house_print(self):
        self.check_custody_fixture("custody-s1353.html", fixed_now="2026-12-18T20:30:00Z")

    def test_custody_defense_and_intelligence_are_independent(self):
        self.check_custody_fixture("custody-defense.html", fixed_now="2026-12-21T07:20:00Z")

    def test_custody_source_label_strikes_then_clears_on_the_next_step(self):
        def inject_test_removal(data):
            # Exercise playback of a verified-removal flag using a test-only
            # copy. The real Rules vote does not modify the bill.
            event = next(e for e in data["events"] if e["id"]=="ndaa-11244-rule-rejected")
            event["custodyTextSourceChanges"] = [{
                "target": "ndaa-11244-published", "source": "intel-bill", "status": "removed"
            }]
        self.check_custody_fixture("custody-source-lifetime.html", inject_test_removal)

    def run_paint_fixture(self, dist, root, fixture, *, reduced_motion=True):
        # The cold-load check waits for actual paints. Chrome's virtual-time
        # DOM dump can end before an iframe receives an animation frame.
        complete = Event()
        results = []

        class FixtureHandler(QuietHandler):
            def do_POST(self):
                if self.path != "/fixture-result":
                    self.send_error(404)
                    return
                size = int(self.headers.get("Content-Length", "0"))
                results.append(json.loads(self.rfile.read(size)))
                self.send_response(204)
                self.end_headers()
                complete.set()

        path = dist / fixture
        path.write_text(path.read_text() + """
<script>
const reportFixture = () => {
  const value = document.body.dataset.result;
  if (!value || value === 'pending') return;
  signal.disconnect();
  fetch('/fixture-result', {method: 'POST', body: JSON.stringify({
    result: value, fitMeasurements: JSON.parse(document.body.dataset.fitMeasurements || '[]')
  })});
};
const signal = new MutationObserver(reportFixture);
signal.observe(document.body, {attributes: true, attributeFilter: ['data-result']});
reportFixture();
</script>
""")
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(FixtureHandler, directory=dist)) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                command = [CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
                           *(["--force-prefers-reduced-motion"] if reduced_motion else []),
                           "--user-data-dir=" + str(root / "chrome"),
                           f"http://127.0.0.1:{server.server_port}/{fixture}"
                           + ("" if reduced_motion else "?motion")]
                with subprocess.Popen(command, stdout=subprocess.DEVNULL,
                                      stderr=subprocess.DEVNULL) as chrome:
                    try:
                        self.assertTrue(complete.wait(45), f"{fixture} did not finish")
                        report = results[0]
                        if report["fitMeasurements"]:
                            print(f"\n{fixture} Fit geometry: {json.dumps(report['fitMeasurements'])}", flush=True)
                        self.assertEqual(report["result"], "pass", fixture)
                    finally:
                        chrome.terminate()
                        try:
                            chrome.wait(timeout=5)
                        except subprocess.TimeoutExpired:
                            chrome.kill()
            finally:
                server.shutdown()
                thread.join()

    def check_custody_fixture(self, fixture, mutate_data=None, *, fixed_now=None, reduced_motion=True, before_scripts="", real_paint=False, include_changelog=False):
        with TemporaryDirectory() as workspace:
            root = Path(workspace)
            for name in ("README.md", "AGENTS.md"):
                copyfile(HERE.parent / name, root / name)
            if include_changelog:
                copyfile(HERE.parent / "CHANGE.log", root / "CHANGE.log")
            copytree(HERE.parent / "watch", root / "watch")
            if mutate_data:
                p = root / "watch" / "data.json"
                data = json.loads(p.read_text())
                mutate_data(data)
                p.write_text(json.dumps(data))
            build_board_fixture(root, include_alert=fixture == "red-alert.html")
            dist = root / "dist"
            if fixed_now:
                html = dist / "index.html"
                script = (
                    "<script>{const NativeDate=Date,instant=NativeDate.parse("
                    "new URLSearchParams(location.search).get('fixtureDate') ?? "
                    + json.dumps(fixed_now)
                    + ");window.Date=class extends NativeDate{constructor(...args){"
                    "super(...(args.length?args:[instant]));}static now(){return instant;}};}</script>"
                )
                html.write_text(html.read_text().replace("<main id=", script + f"<script>{before_scripts}</script><main id=", 1))
            copyfile(HERE / "browser" / fixture, dist / fixture)
            if fixed_now or real_paint:
                self.run_paint_fixture(dist, root, fixture, reduced_motion=reduced_motion)
                return
            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=dist)) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([
                        CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
                        "--force-prefers-reduced-motion", "--virtual-time-budget=15000",
                        "--user-data-dir=" + str(root / "chrome"), "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/{fixture}",
                    ], capture_output=True, text=True, timeout=95, check=True)
                    body = re.search(r"<body[^>]*>", result.stdout)
                    self.assertIn('data-result="pass"', body.group() if body else result.stdout)
                finally:
                    server.shutdown()
                    thread.join()

    def test_custody_badges_pop_in_playback_order(self):
        with TemporaryDirectory() as workspace:
            root = Path(workspace)
            for name in ("README.md", "AGENTS.md"):
                copyfile(HERE.parent / name, root / name)
            copytree(HERE.parent / "watch", root / "watch")
            build_board_fixture(root)
            dist = root / "dist"
            copyfile(HERE / "browser/custody-motion.html", dist / "test-custody-motion.html")
            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=dist)) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([
                        CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
                        "--virtual-time-budget=15000",
                        "--user-data-dir=" + str(root / "chrome"), "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/test-custody-motion.html",
                    ], capture_output=True, text=True, timeout=95, check=True)
                    body = re.search(r"<body[^>]*>", result.stdout)
                    self.assertIn('data-result="pass"', body.group() if body else result.stdout)
                finally:
                    server.shutdown()
                    thread.join()

    def test_organ_text_sources_uses_an_overhead_nonprocedural_route(self):
        # Routing yields between real rendering slices; virtual time can
        # consume the polling budget while Linux Chrome is still computing.
        self.check_custody_fixture("text-sources-organ.html", real_paint=True)

    def test_replay_today_redraws_text_sources_once_after_the_day(self):
        with TemporaryDirectory() as workspace:
            root = Path(workspace)
            for name in ("README.md", "AGENTS.md"):
                copyfile(HERE.parent / name, root / name)
            copytree(HERE.parent / "watch", root / "watch")
            # Keep the synthetic quiet Dec. 13 scenario distinct from the
            # new interview replay tested by custody-iran-evidence.html.
            fixture_data = root / "watch" / "data.json"
            fixture_records = json.loads(fixture_data.read_text())
            interview = "organ-iran-cutoff-duckworth-interview"
            fixture_records["replay"] = [
                frame for frame in fixture_records["replay"] if interview not in frame["records"]
            ]
            fixture_data.write_text(json.dumps(fixture_records))
            build_board_fixture(root)
            dist = root / "dist"
            copyfile(HERE / "browser/text-sources-replay-today.html", dist / "text-sources-replay-today.html")
            fixture = (dist / "explorer.html").read_text()
            fake_clock = """<script>
            const RealDate=Date;
            const fixtureNow=RealDate.parse(new URLSearchParams(location.search).get('fixtureDay')+'T18:00:00Z');
            window.Date=class extends RealDate {
              constructor(...args){super(...(args.length?args:[fixtureNow]));}
              static now(){return fixtureNow;}
            };
            </script>"""
            (dist / "text-sources-replay-fixture.html").write_text(fixture.replace("<meta charset=", fake_clock+"<meta charset=", 1))
            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=dist)) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([
                        CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
                        "--force-prefers-reduced-motion", "--virtual-time-budget=24000",
                        "--user-data-dir=" + str(root / "chrome"), "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/text-sources-replay-today.html",
                    ], capture_output=True, text=True, timeout=95, check=True)
                    body = re.search(r"<body[^>]*>", result.stdout)
                    self.assertIn('data-result="pass"', body.group() if body else result.stdout)
                finally:
                    server.shutdown()
                    thread.join()

    def test_dated_trails_and_badge_visibility_at_desktop_and_phone_widths(self):
        with TemporaryDirectory() as workspace:
            root = Path(workspace)
            for name in ("README.md", "AGENTS.md"):
                copyfile(HERE.parent / name, root / name)
            copytree(HERE.parent / "watch", root / "watch")
            # Keep the synthetic quiet Dec. 13 scenario distinct from the
            # new interview replay tested by custody-iran-evidence.html.
            fixture_data = root / "watch" / "data.json"
            fixture_records = json.loads(fixture_data.read_text())
            interview = "organ-iran-cutoff-duckworth-interview"
            fixture_records["replay"] = [
                frame for frame in fixture_records["replay"] if interview not in frame["records"]
            ]
            fixture_data.write_text(json.dumps(fixture_records))
            build_board_fixture(root)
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
                later_updates = {"senate-2913-rescheduled", "iran-house-cutoff-draft", "ndaa-11244-published", "ndaa-11244-house-referral", "ndaa-11244-rules", "house-funding-substitute-1520",
                                 "ndaa-11244-rule-recommended", "fia-conditional-attachment", "senate-2913-cloture-failed"}
                later_updates.update(row["id"] for row in data["events"] if row["lane"] in {"organ", "fia"} or row.get("date", "") >= "2026-12-10" and row["id"] != "funding-cliff")
                data["events"] = [row for row in data["events"] if row["id"] not in later_updates]
                data["replay"] = [step for step in data["replay"] if not
                                  ({vote["id"]} | later_updates).intersection(step["records"])]
                for row in data["next"]:
                    if "forecast" in row:
                        forecast = row["forecast"]
                        row.update(forecast.pop("priorSummary", {}))
                        forecast.pop("active", None)
                data_path.write_text(json.dumps(data))
                build_board_fixture(root)
            (dist / "forecast-current.html").write_text("""<!doctype html><meta charset="utf-8"><body data-result="pending">
            <iframe src="current-explorer.html?board=legacy&acts=Ukraine&replay=senate-2913-cloture" width="1200" height="900"></iframe>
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
                    const wording = 'Cloture vote postponed · Taking up bill for debate';
                    const panelLabel = [...doc.querySelectorAll('#replay-day-entity-list .ukraine-badge-label')]
                        .find(el => el.textContent === wording);
                    const fits = el => el && el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1;
                    if (!fits(badge) || !fits(panelLabel) || badge.textContent !== wording) {
                        throw new Error('postponement label overflows the graph or activity pane: '+JSON.stringify({
                          board:[badge?.textContent,badge?.clientWidth,badge?.scrollWidth],
                          pane:[panelLabel?.textContent,panelLabel?.clientWidth,panelLabel?.scrollWidth],
                          available:[...doc.querySelectorAll('#replay-day-entity-list .ukraine-badge-label')].map(el=>el.textContent)}));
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
                    const nested = [...(lead?.nextElementSibling?.querySelectorAll(':scope > li') ?? [])];
                    if (ndaa.firstElementChild?.nextElementSibling !== ndaaTitle ||
                        !ndaaTitle?.firstElementChild?.matches('[data-icon="frankenstein"]') ||
                        lead?.hidden !== false || !lead.textContent.includes('That is not enactment.') ||
                        !lead.querySelector(':scope > a')?.href.endsWith('#page=38') ||
                        !lead.textContent.includes('carries selected Intelligence Authorization Act') ||
                        lead.textContent.includes('%') ||
                        nested.length !== 2 || !nested[0].textContent.includes('§6612') ||
                        !nested[0].textContent.includes('100% included') || !nested[1].textContent.includes('§622') ||
                        !nested[1].textContent.includes('0% included') || comp.hasAttribute('data-carrier-forecast'))
                        throw new Error('H.R. 11244 needs a checkbox-adjacent stamp and explicitly draft-scoped provision percentages');
                    const pentagonRow = [...doc.querySelectorAll('[data-carrier-forecast="Organ"] li')]
                        .find(row => row.textContent.includes('$2.3B in additional Pentagon funding'));
                    if (!pentagonRow?.textContent.includes('(in congressionally approved text)') ||
                        pentagonRow.hasAttribute('data-carrier-estimate') ||
                        !pentagonRow.querySelector('a')?.href.endsWith('#page=9'))
                        throw new Error('posted Pentagon funds must not render as a forecast');
                    const tone=frame.contentWindow.getComputedStyle(stamp);
                    if (tone.backgroundColor !== 'rgb(237, 98, 90)' || tone.width !== tone.height ||
                        parseFloat(tone.width) < parseFloat(tone.fontSize)*1.5 || tone.borderRadius !== '0px') {
                        throw new Error('carrier stamp should be a larger red square');
                    }
                    const organCarrier=doc.querySelector('[data-carrier-forecast="Organ"]');
                    if (!organCarrier.textContent.includes('Both chambers agreed') ||
                        !organCarrier.textContent.includes('not shown as enacted') ||
                        organCarrier.querySelector('[data-carrier-estimate]'))
                      throw new Error('The accepted Organ text must not retain pre-vote odds');
                    for(const carrier of doc.querySelectorAll('[data-carrier-forecast="Ukraine"]')){
                        const lead = carrier.querySelector('.act-carrier-lead');
                        if (lead?.textContent !== 'This bill will likely be Frankensteined to be the carrier of text from the following act(s):' ||
                            lead.nextElementSibling?.tagName !== 'UL') throw new Error('missing Frankenstein bill lead-in');
                        const rows=[...carrier.querySelectorAll('li')];
                        const estimates=rows.filter(row=>row.hasAttribute('data-carrier-estimate'));
                        const confirmed=rows.length-estimates.length;
                        if(!rows[0].textContent.startsWith('Extending government funding') ||
                            rows.slice(0,confirmed).some(row=>row.hasAttribute('data-carrier-estimate')) ||
                            rows.slice(confirmed).some(row=>!row.hasAttribute('data-carrier-estimate')))
                            throw new Error('Confirmed text must appear before forecasts, with funding first');
                        const pinned=carrier.dataset.carrierForecast==='Organ'?0:1;
                        const odds=estimates.slice(pinned+2).map(row=>Number(row.textContent.match(/[(]([0-9]+)% chance/)?.[1]));
                        if(!estimates[pinned]?.textContent.includes('(NDAA)') || !estimates[pinned+1]?.textContent.includes('(IAA)') ||
                            odds.some((value,i)=>!Number.isFinite(value)||(i>0&&value>odds[i-1])))
                            throw new Error('Forecasts must keep the funding, NDAA, IAA, then descending odds order');
                    }
                    const ukraineFunding=doc.querySelector('[data-carrier-forecast="Ukraine"] li').textContent;
                    if(!ukraineFunding.includes('of its text stitched in). The first procedural vote') ||
                        !ukraineFunding.includes('under H.R. 2913. If Congress') ||
                        doc.querySelector('#act-filter').textContent.includes('of its text wrapped in'))
                        throw new Error('Use stitched in throughout the dropdown and separate the funding sentences');
                    const fundingLinks=[...doc.querySelectorAll('.act-funding-highlight')];
                    if(fundingLinks.length!==2 || !fundingLinks.every(link=>link.textContent==='Extending government funding' &&
                        frame.contentWindow.getComputedStyle(link).backgroundColor===tone.backgroundColor))
                        throw new Error('funding links must share the Frankenstein red highlight');
                    const checkboxes = [...doc.querySelectorAll('#act-filter input')];
                    if (checkboxes.map(x=>x.value).join(',') !== 'NDAA,IAA,FIA,Organ,Ukraine,Memorial' ||
                        !doc.querySelector('[data-carrier-forecast="Organ"]').textContent.includes('Extending government funding (in congressionally approved text).') ||
                        !doc.querySelector('[data-carrier-forecast="Ukraine"]').textContent.includes('Extending government funding (5% chance of having some of its text stitched in)') ||
                        [...doc.querySelectorAll('[data-icon]')].some(icon=>!icon.title) ||
                        !doc.querySelector('.board-key-action[data-event="lex-frankenstein"]') ||
                        !!doc.querySelector('.board-key-events :is([data-icon="scheduled-vote"],[data-icon="committee-hold"])')) throw new Error('carrier menu or icon definitions missing');
                    const ndaaForecast=doc.querySelector('[data-carrier-forecast="NDAA"]').textContent;
                    if (!doc.querySelector('[data-carrier-forecast="NDAA"] .act-carrier-items:not(.act-carrier-resolved) li')?.textContent.startsWith('Extending government funding') ||
                        !ndaaForecast.includes('H.R. 11245') || ndaaForecast.includes('65% chance') ||
                        !ndaaForecast.includes('H.Res. 1691 was rejected') || !ndaaForecast.includes('H.R. 11245 is still separate') ||
                        !doc.querySelector('[data-standalone-iaa]').textContent.includes('No verified additions'))
                        throw new Error('Act picker must distinguish possible NDAA additions from standalone IAA');
                    for (const width of [761, 1024, 1200, 1348, 1375]) {
                        frame.width=width;
                        const active = doc.querySelector('#replay-day-entity').getBoundingClientRect();
                        const filters = doc.querySelector('[aria-controls="board-bill-filter-panel"]').getBoundingClientRect();
                        const eyes = doc.querySelector('.board-watch-toggle').getBoundingClientRect();
                        const legend = doc.querySelector('.board-key-events').getBoundingClientRect();
                        if (eyes.right > filters.left || filters.right > active.left ||
                            active.right > doc.documentElement.clientWidth || eyes.left < 0 ||
                            ![eyes, filters, active].every(box => box.width > 0 && box.height >= 40) ||
                            legend.width < doc.documentElement.clientWidth / 3)
                            throw new Error('Overlapping or squeezed board controls at '+width+'px');
                    }
                    for (const width of [1400, 1650, 1950]) {
                        frame.width=width;
                        const activity=doc.querySelector('#replay-day-entity').getBoundingClientRect();
                        const hide=doc.querySelector('#board-badge-visibility').getBoundingClientRect();
                        const filters=doc.querySelector('#board-bill-filter-toggle') ??
                            doc.querySelector('[aria-controls="board-bill-filter-panel"]');
                        const filterPosition=filters.getBoundingClientRect();
                        const legend=doc.querySelector('.board-key-events').getBoundingClientRect();
                        const end=doc.querySelector('#board-fog').getBoundingClientRect();
                        if (legend.width<=0 || legend.right>filterPosition.left || legend.bottom<=activity.top ||
                            activity.bottom<=legend.top || activity.right>hide.left ||
                            filterPosition.right>activity.left || activity.bottom<=hide.top ||
                            hide.bottom<=activity.top || end.right>doc.documentElement.clientWidth)
                            throw new Error('Legend and all controls must fit one row at '+width+'px');
                    }
                    frame.width=1200;
                    const verifyStamp = icon => {
                        const css = frame.contentWindow.getComputedStyle(icon);
                        return css.backgroundColor === 'rgb(237, 98, 90)' && css.borderRadius === '0px' && css.width === css.height;
                    };
                    if (![...doc.querySelectorAll('[data-icon="frankenstein"]')].every(verifyStamp))
                        throw new Error('Frankenstein icon does not use the shared red square');
                    doc.querySelector('input[value="NDAA"]').click();
                    doc.querySelector('input[value="Organ"]').click();
                    const carrierNames = [...doc.querySelectorAll('#act-filter label .act-option-name')]
                        .filter(label=>{const icon=label.querySelector('[data-icon="frankenstein"]');return icon&&verifyStamp(icon);})
                        .map(label=>label.closest('label').querySelector('input').value);
                    if (carrierNames.join(',') !== 'NDAA,Organ,Ukraine,Memorial')
                        throw new Error('Act picker rows mark the four documented carrier tracks: '+carrierNames);
                    const upcoming = [...picker.options].filter(o => ['scheduled','forecast'].includes(o.dataset.kind));
                    if (upcoming.some(o=>o.textContent.includes('H.R. 2913') || o.textContent.includes('Committee meeting on H.R. 11244')))
                        throw new Error('superseded schedule showing as upcoming');
                    const go = (label) => {
                        const option = [...picker.options].find(o=>o.textContent.includes(label));
                        if (!option || option.dataset.kind !== 'recorded') throw new Error('missing recorded stop '+label);
                        picker.value=option.value;
                        picker.dispatchEvent(new Event('change'));
                        return option;
                    };
                    go('falls short, 45–50');
                    doc.querySelector('#replay-day-entity').click();
                    const oldSchedule = doc.querySelector('[data-activity="senate-2913-rescheduled"] .board-day-badge');
                    if (!oldSchedule) throw new Error('superseded schedule history is missing');
                    if (!oldSchedule.querySelector('[data-icon="scheduled-vote"]'))
                        throw new Error('superseded schedule must use the calendar rather than the book');
                    oldSchedule.click();
                    const scheduleMark=doc.querySelector('.approval-flow [data-board-mark-id="event:senate-2913-rescheduled"]');
                    if (!scheduleMark?.classList.contains('board-day-highlight') ||
                        scheduleMark.dataset.boardNode !== 'senate-floor-access' || doc.querySelector('#evidence-dialog').open ||
                        !picker.selectedOptions[0].textContent.includes('reschedules'))
                        throw new Error('calendar did not center its historical badge at the Senate gate');
                    const queue=['bill:ukraine','event:ukraine-senate-first-reading','event:ukraine-senate-calendar',
                        'event:senate-procedure','event:senate-2913-cloture','event:senate-2913-rescheduled']
                        .map(id=>doc.querySelector('.approval-flow [data-board-mark-id="'+id+'"]'));
                    const mid=el=>el.offsetTop+el.offsetHeight/2;
                    if(queue.some((el,i)=>!el || Math.abs(mid(el)-mid(queue[0]))>2 ||
                        i>0&&el.offsetLeft<queue[i-1].offsetLeft+queue[i-1].offsetWidth))
                        throw new Error('H.R. 2913 floor setup and its rescheduled badge must stay in one ordered row');
                    const icon=scheduleMark.querySelector('[data-icon="scheduled-vote"]');
                    const iconBox=icon.getBoundingClientRect(), scheduleBox=scheduleMark.getBoundingClientRect();
                    if (!scheduleMark.classList.contains('badge-metaphor-in-corner') ||
                        iconBox.left < scheduleBox.left+scheduleBox.width/2 ||
                        iconBox.top > scheduleBox.top+scheduleBox.height/2)
                        throw new Error('calendar is not in the upper-right corner');
                    scheduleMark.click();
                    if (!doc.querySelector('#inspector [data-metaphor="scheduled-vote"]')?.textContent.includes('not its result'))
                        throw new Error('calendar needs its definition in the evidence pane');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    go('falls short, 45–50');
                    const voteCard=doc.querySelector('[data-board-mark-id="event:senate-2913-cloture-failed"]');
                    if (voteCard?.dataset.boardNode !== 'senate-floor-access') throw new Error('failed vote moved past its gate');
                    go('Rules Committee recommends H.Res. 1691');
                    if (!doc.querySelector('[data-board-mark-id="event:ndaa-11244-rule-recommended"]'))
                        throw new Error('The exact rules recommendation stays reachable from Jump to');
                    if(!upcoming.some(o=>o.textContent.includes('Senate vote on ending debate on the House H.R. 1520')) ||
                       !upcoming.some(o=>o.textContent.includes('Committee to consider new rules')))
                        throw new Error('Both verified scheduled decisions must be available');
                    const trainIDs=['bill:ndaa-compromise','event:ndaa-11244-rules',
                        'event:ndaa-11244-rule-recommended','event:fia-conditional-attachment'];
                    const trainMark=id=>doc.querySelector('[data-board-mark-id="'+id+'"]');
                    const beforeTrain=trainIDs.map(id=>trainMark(id)?.offsetLeft);
                    go('House rejects H.Res. 1691');
                    const rejection=trainMark('event:ndaa-11244-rule-rejected');
                    const blocked=trainMark('event:fia-conditional-attachment');
                    const nextMeeting=trainMark('event:ndaa-11244-new-rules-meeting');
                    if(trainIDs.some((id,i)=>!trainMark(id)||trainMark(id).offsetLeft!==beforeTrain[i]) ||
                       rejection?.dataset.boardNode!=='house-floor-access' ||
                       !blocked?.textContent.includes('Route blocked') ||
                       !blocked.title.includes('remained separate') ||
                       rejection.offsetLeft<blocked.offsetLeft+blocked.offsetWidth ||
                       !nextMeeting?.textContent.includes('Dec. 14 · House Rules Committee meeting') ||
                       nextMeeting.offsetTop!==rejection.offsetTop ||
                       nextMeeting.offsetLeft<rejection.offsetLeft+rejection.offsetWidth)
                        throw new Error('Rejection and meeting must append at 3H without moving or removing existing train badges');
                    const ndaaLead=trainMark('bill:ndaa-compromise');
                    if(!ndaaLead?.querySelector('[data-icon="frankenstein"]') ||
                       !trainMark('event:ndaa-11244-rules')?.querySelector('[data-icon="procedure"]'))
                        throw new Error('Only the carrier text uses Frankenstein, not the Rules meeting');
                    ndaaLead.click();
                    if(!doc.querySelector('#evidence-dialog').open ||
                       !doc.querySelector('#inspector').textContent.includes('H.R. 11244'))
                        throw new Error('The lead badge must open its published-text evidence');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    doc.querySelector('#board-fit').click();
                    const viewport=doc.querySelector('#flow-scroll').getBoundingClientRect();
                    const surface=doc.querySelector('.approval-flow');
                    const board=surface.getBoundingClientRect(),scale=board.width/surface.offsetWidth;
                    for(const badge of [...trainIDs.map(trainMark),rejection,nextMeeting]){
                        const top=board.top+badge.offsetTop*scale,left=board.left+badge.offsetLeft*scale;
                        if(top<viewport.top-1||top+badge.offsetHeight*scale>viewport.bottom+1||
                           left<viewport.left-1||left+badge.offsetWidth*scale>viewport.right+1)
                            throw new Error('Fit to view cropped the H.R. 11244 train');
                    }
                    const resolution=id=>doc.querySelector('[data-board-mark-id="event:iran-withdrawal-house-'+id+'"]');
                    const isSimple=el=>el?.textContent.trim()==='H.Con.Res. 126' &&
                        !!el.querySelector('[data-icon="draft"]') && !el.querySelector('.ukraine-badge-label');
                    go('H.Con.Res. 126 referred to House Foreign Affairs');
                    if(!isSimple(resolution('referred')))throw new Error('Referral badge should show only the book and resolution number');
                    go('House sets H.Con.Res. 126 debate without objection');
                    const consent=resolution('debate-consent');
                    if(!isSimple(consent)||consent.dataset.edgeDock||consent.dataset.boardNode!=='house-floor-access'||
                        consent.dataset.motion!=='route'||
                        !doc.querySelector('path[data-code="2A.2"]').classList.contains('replay-trail')||resolution('passed'))
                        throw new Error('Same book badge must travel on 2A.2 and stop at 3H');
                    doc.querySelector('#replay-next').click();
                    const floor=resolution('taken-up');
                    if(!isSimple(floor)||floor.dataset.boardNode!=='house'||floor.dataset.motion!=='route')
                        throw new Error('Next must carry the same icon and number on 3H.1 to 4H');
                    go('House passes Iran withdrawal resolution');
                    if(resolution('passed')?.dataset.boardNode!=='house-pass-version'||
                       !resolution('passed').querySelector('[data-icon="vote"]')||
                       !isSimple(doc.querySelector('[data-board-mark-id="document:iran-withdrawal-house-passed"]')))
                        throw new Error('Keep the document at 5H and its recorded ballot separate');
                    const onlyFIA=doc.querySelector('#act-filter input[value="FIA"]');
                    const inputs=[...doc.querySelectorAll('#act-filter input')];
                    if(!onlyFIA.checked)onlyFIA.click();
                    for(const input of inputs)if(input!==onlyFIA&&input.checked)input.click();
                    go('H.R. 11245 introduced in the House');
                    const fia=id=>doc.querySelector('[data-board-mark-id="event:'+id+'"]');
                    if(fia('fia-house-introduced')?.dataset.boardNode!=='draft')
                        throw new Error('FIA has no standalone introduction');
                    go('H.R. 11245 referred to House Judiciary and Intelligence');
                    if(fia('fia-house-referred')?.dataset.boardNode!=='house-committee'||
                       !doc.querySelector('path[data-code="1.1"]').classList.contains('replay-trail'))
                        throw new Error('FIA referral must follow the referral wire');
                    fia('fia-house-referred').click();
                    if(!doc.querySelector('#evidence-dialog').open||[...doc.querySelectorAll('#inspector .committee-referrals li')].map(x=>x.textContent).join(',')!==
                       'Judiciary,Permanent Select Committee on Intelligence')
                        throw new Error('FIA panel must name both committees');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    go('Rules ties 6–6 on allowing a warrant-amendment vote');
                    const warrant=fia('fia-warrant-rule-vote');
                    if(!warrant?.querySelector('[data-icon="vote"]'))
                        throw new Error('FIA warrant motion needs a separate committee vote record');
                    const fiaFloorCard=doc.querySelector('#flow-house-floor-access');
                    const cardPole=fiaFloorCard.querySelector('.board-badge-pole');
                    const topOfWarrant=fiaFloorCard.offsetTop-warrant.offsetTop-warrant.offsetHeight/2;
                    const visibleFloorMarks=[...doc.querySelectorAll('[data-board-node="house-floor-access"][data-board-mark-id]')]
                        .filter(el=>!el.hidden&&!el.classList.contains('bill-filtered')&&el.offsetHeight);
                    if(visibleFloorMarks.length===1&&Math.abs(cardPole.offsetHeight-topOfWarrant)>1)
                        throw new Error('FIA-only pole must end at its topmost visible badge');
                    warrant.click();
                    if(!doc.querySelector('#evidence-dialog').open||
                       !doc.querySelector('#inspector').textContent.includes('6 yes, 6 no')||
                       !doc.querySelector('#inspect-crumbs').textContent.includes('Foreign Intelligence Accountability Act'))
                        throw new Error('Clicking the FIA warrant badge must show its vote and standalone-bill breadcrumb');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    go('House rejects H.Res. 1691');
                    if(doc.querySelectorAll('[data-board-mark-id="event:ndaa-11244-rule-rejected"]').length!==1||
                        !fia('ndaa-11244-new-rules-meeting')||
                        ![...picker.options].some(o=>o.dataset.kind==='scheduled'&&o.textContent.includes('consider new rules'))||
                        doc.querySelector('[data-board-mark-id="bill:ndaa-compromise"]')?.hidden===false)
                        throw new Error('FIA-only must show shared Rules history but not the NDAA bill');
                    for(const input of inputs)if(!input.checked)input.click();
                    const house = go('House Rules Committee meeting');
                    const meeting = doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-rules"]');
                    if (!meeting || meeting.dataset.boardNode !== 'house-floor-access') throw new Error('missing historic committee meeting');
                    go('Rules Committee recommends H.Res. 1691');
                    if ([...picker.options].some(o=>o.textContent.includes('could be attached')) ||
                        doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-published"]'))
                        throw new Error('conditional attachment is not a replay stop and draft must not be duplicated');
                    const conditional = doc.querySelector('[data-board-mark-id="event:fia-conditional-attachment"]');
                    const rule = doc.querySelector('[data-board-mark-id="event:ndaa-11244-rule-recommended"]');
                    if (!conditional?.querySelector('.replay-conditional-arrow') || rule?.dataset.boardNode !== 'house-floor-access')
                        throw new Error('missing recommended rule or conditional attachment at 3H');
                    conditional.click();
                    const pane=doc.querySelector('#inspector');
                    const billLink=pane.querySelector('h2 [data-event="lex-hr11245"]');
                    if(pane.querySelector(':scope > .evidence-timestamp')?.textContent!=='Today · Wed, Dec 9')
                        throw new Error('Show the full header date without inventing an unknown time');
                    pane.querySelector('h2 [data-event="lex-hr11244"]').click();
                    if(pane.querySelector(':scope > .evidence-timestamp')?.textContent!=='6:49 p.m. ET · Tue, Dec 8')
                        throw new Error('Show the verified Eastern timestamp with the full date');
                    doc.querySelector('#evidence-dialog [data-back]').click();
                    if(!billLink||!pane.querySelector('h2 [data-event="lex-hr11244"]'))
                        throw new Error('Both numbered bills must link to distinct evidence profiles');
                    pane.querySelector('h2 [data-event="lex-hr11245"]').click();
                    if(!pane.querySelector('h2')?.textContent.includes('Foreign Intelligence Accountability Act')||
                        !pane.textContent.includes('December 31, 2029')||
                        !pane.querySelector('[data-person="bio-c001087"]')||
                        !pane.querySelector('a[href*="BILLS-119hr11245ih"]'))
                        throw new Error('The standalone surveillance bill needs its text, sponsor and scope');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    go('Senate files to end debate');
                    const organAtSenate=doc.querySelector('[data-board-mark-id="bill:organ"]');
                    const carriedFunding=doc.querySelector('[data-board-mark-id="event:house-funding-substitute-1520"]');
                    if (organAtSenate?.dataset.boardNode !== 'senate-floor-access' ||
                        carriedFunding?.dataset.boardNode !== organAtSenate.dataset.boardNode ||
                        !carriedFunding?.textContent.includes('House funding text'))
                        throw new Error('Organ and funding text did not arrive together at the Senate gate');
                    const posted = [...picker.options].find(o => o.textContent.includes('House publishes FY2027 NDAA draft as H.R. 11244'));
                    if (!posted || posted.dataset.kind !== 'recorded') throw new Error('missing NDAA publication stop');
                    picker.value = posted.value;
                    picker.dispatchEvent(new Event('change'));
                    let publication = doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-published"]');
                    const funding = doc.querySelector('.approval-flow [data-board-mark-id="event:house-funding-substitute-1520"]');
                    if (!publication?.textContent.includes('House draft') || !publication.querySelector('[data-icon="frankenstein"]') || publication.dataset.boardNode !== 'agreed-text' || !publication.querySelector('.bill-watch-flag') ||
                        !funding || funding.dataset.boardNode !== 'house-edits' ||
                        publication.dataset.documentCode === funding.dataset.documentCode ||
                        doc.querySelector('.approval-flow [data-board-mark-id="event:ndaa-11244-rules"]')) {
                        throw new Error('funding, NDAA publication, and the scheduled meeting must stay separate');
                    }
                    const omission=doc.querySelector('[data-board-mark-id="event:ndaa-11244-omits-hr8800-sec219"]');
                    if(!omission?.textContent.includes('H.R. 8800 §219')||
                        !omission.textContent.includes('Left out of this draft')||
                        omission.querySelector('[data-icon="vote"]')||omission.dataset.boardNode!=='agreed-text'||
                        Math.abs(omission.offsetTop-publication.offsetTop)>2||
                        omission.offsetLeft<publication.offsetLeft+publication.offsetWidth)
                        throw new Error('Source-qualified omission belongs beside the December published draft, not a ballot');
                    omission.click();
                    const omissionPane=doc.querySelector('#inspector');
                    if(!omissionPane.textContent.includes('cyber hardening')||
                       !omissionPane.querySelector('a[href*="BILLS-119hr8800eh"]')||
                       !omissionPane.querySelector('a[href*="BILLS-119hr11244ih"]'))
                        throw new Error('Omission panel must distinguish and cite both provisions numbered 219');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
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
                    if (!watchBox || watchBox.checked || watchBox.defaultChecked ||
                        watchBox.parentElement.nextElementSibling?.textContent!=='Bill filters' ||
                        win.getComputedStyle(eyes).visibility!=='hidden') throw new Error('graph eyes should start unchecked and hidden');
                    watchBox.click();
                    if (win.getComputedStyle(eyes).visibility!=='visible') throw new Error('watch eyes did not appear when checked');
                    watchBox.click();
                    if (win.getComputedStyle(eyes).visibility!=='hidden' ||
                        win.getComputedStyle(publication).visibility!=='visible' || picker.value!==oldDate)
                        throw new Error('hiding watch eyes affected the badge or date');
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
                        !doc.querySelector('#inspector [data-metaphor="committee-hold"]'))
                        throw new Error('The committee-vote pane must explain what the report wait means');
                    doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                    selectReplay('committee formally reports H.R. 1520');
                    if (mark('bill:organ')?.dataset.boardNode!=='house-floor-access' ||
                        !doc.querySelector('path[data-code="2A.1"].replay-trail') ||
                        mark('event:organ-house-markup')?.dataset.edgeDock!=='2A.1' ||
                        mark('event:organ-house-markup').querySelector('.committee-hold-hand'))
                        throw new Error('Formal report must release the hold but retain the committee vote');
                    for (const input of checkboxes.filter(input=>input.checked && input.value!=='Organ')) input.click();
                    const amendmentStop=[...picker.options].find(o=>o.textContent.includes('adopts substitute amendment 7028'));
                    picker.value=amendmentStop.value;
                    picker.dispatchEvent(new Event('change'));
                    const senateBill=mark('bill:organ'), senateAmendment=mark('event:organ-senate-amendment');
                    if (!senateAmendment || senateAmendment.dataset.boardNode!=='senate' ||
                        senateAmendment.offsetLeft<senateBill.offsetLeft+senateBill.offsetWidth ||
                        Math.abs(senateAmendment.offsetTop+senateAmendment.offsetHeight/2-
                           senateBill.offsetTop-senateBill.offsetHeight/2)>1)
                        throw new Error('S.Amdt. 7028 must sit immediately to the right of H.R. 1520 on the Senate row');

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
                    if (win.getComputedStyle(fundingEye).visibility!=='hidden') throw new Error('funding eyes ignore the unchecked switch after replay');
                    watchBox.click();
                    if (win.getComputedStyle(fundingEye).visibility!=='visible') throw new Error('funding eyes did not appear when checked');
                    watchBox.click();
                    fundingBadge.click();
                    if (doc.querySelector('#inspector .change-trail') ||
                        fundingBadge.querySelector('[data-icon="frankenstein"]')?.title.includes('does not confirm')!==true)
                        throw new Error('unexpected change trail or missing funding icon');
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
              window.setFixtureDay = (day, utcTime='12:00:00') => { fixtureNow = RealDate.parse(day + 'T' + utcTime + 'Z'); };
              window.Date = class extends RealDate {
                constructor(...args) { super(...(args.length ? args : [fixtureNow])); }
                static now() { return fixtureNow; }
              };
            </script>'''
            explorer.write_text(explorer.read_text().replace("<main id=\"timeline\">", fixture_clock + '<main id="timeline">'))
            current = dist / "current-explorer.html"
            current.write_text(current.read_text().replace('<main id="timeline">',
                fixture_clock.replace("2026-12-07", "2026-12-09") + '<main id="timeline">'))
            (dist / "latest-board.html").write_text('''<!doctype html><meta charset=utf-8><body data-latest="pending">
            <iframe width="1300" height="850"></iframe>
            <script>
              const frame = document.querySelector('iframe');
              frame.onload = async () => {
                const doc = frame.contentDocument;
                const picker=doc.querySelector('#forecast-select');
                const current=()=>picker.selectedOptions[0].textContent;
                const isToday=label=>label.startsWith('Today · ');
                const seen=[current()],errors=[];
                frame.contentWindow.addEventListener('error',e=>errors.push(e.message+' at '+e.lineno));
                const observer=new frame.contentWindow.MutationObserver(()=>seen.push(current()));
                observer.observe(doc.querySelector('#replay-announcement'),{childList:true,subtree:true});
                const until=async (condition,label)=>{
                  for(let n=0;n<350;n++){
                    if(condition())return;
                    await new Promise(resolve=>setTimeout(resolve,60));
                  }
                  throw new Error('Replay wait '+label+' did not complete: '+current()+' / '+JSON.stringify(errors));
                };
                try {
                if(![...doc.querySelectorAll('.approval-flow [data-motion="arrival"]')].some(
                   badge=>badge.getAnimations().length>0))
                  throw new Error('Fresh load must spread existing badges into place before Today playback');
                // Switch the preview into its narrow layout during playback.
                frame.width=700;
                await until(()=>current().includes('Senate files to end debate'),'initial replay');
                const timeline=doc.querySelector('#replay-timeline-scroll');
                if(Math.abs(timeline.scrollLeft-(timeline.scrollWidth-timeline.clientWidth))>2)
                  throw new Error('The initial view should fit the end of the upcoming calendar after resize');
                const selected=current();
                frame.width=1300;
                // Flush the iframe layout, then deliver the same resize
                // event a browser sends when the viewport changes.
                void frame.offsetWidth;
                frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('resize'));
                await until(()=>picker.getBoundingClientRect().width>0&&
                  doc.querySelector('.forecast-choice .replay-arrows')?.getBoundingClientRect().width>0,'desktop controls');
                const controls=doc.querySelector('.replay-navigation-row').getBoundingClientRect();
                const buttons=doc.querySelector('.replay-arrows').getBoundingClientRect();
                if(Math.abs(controls.right-buttons.right)>2)
                  throw new Error('Desktop Jump to buttons must sit at the right edge of their row: '+[controls.right,buttons.right,controls.width,picker.getBoundingClientRect().width]);
                const widthBefore=picker.getBoundingClientRect().width;
                picker.selectedIndex=picker.options.length-1;
                if(Math.abs(picker.getBoundingClientRect().width-widthBefore)>1)
                  throw new Error('Jump to width must not change with the selected option');
                picker.selectedIndex=[...picker.options].findIndex(o=>o.textContent===selected);
                for(const id of ['forecast-select','replay-mobile-date']){
                  const today=[...doc.getElementById(id).options].filter(option=>
                    option.dataset.kind==='recorded'&&isToday(option.textContent));
                  if(today.length<4||today[0].textContent!==selected||
                     !today[1].textContent.includes('Senate receives the House funding rewrite')||
                     !today[2].textContent.includes('falls short, 45–50'))
                    throw new Error('Both Jump to menus must put the last recorded event first within Today');
                }
                frame.width=1300;
                for(const id of ['forecast-select','replay-mobile-date']){
                  const menu=doc.getElementById(id);
                  const label=menu.selectedOptions[0].textContent;
                  if(!label.startsWith('Today · Wed, Dec 9 · Organ · 7:46 p.m. ET · Senate files'))
                    throw new Error('Both date menus must show date, Act, time, then event: '+label);
                  const noTime=[...menu.options].find(o=>o.textContent.includes('Rules Committee recommends H.Res. 1691'));
                  if(!noTime?.textContent.startsWith('Today · Wed, Dec 9 · NDAA + FIA · Rules Committee recommends'))
                    throw new Error('A missing time must not leave a placeholder or extra separator');
                }
                doc.querySelector('[data-board-mark-id="event:organ-senate-stopgap-cloture-filed"]').click();
                if(doc.querySelector('#inspector > .evidence-timestamp')?.textContent!=='Today · 7:46 p.m. ET · Wed, Dec 9')
                  throw new Error('Today must be followed by the verified time and abbreviated date');
                doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                const organ = doc.querySelector('[data-board-mark-id="bill:organ"]');
                const rule = doc.querySelector('[data-board-mark-id="event:ndaa-11244-rule-recommended"]');
                const ballot = doc.querySelector('[data-board-mark-id="event:senate-2913-cloture-failed"]');
                if (!(selected.includes('Senate files to end debate') &&
                  organ?.dataset.boardNode === 'senate-floor-access' && rule && ballot)){
                  document.body.dataset.latest=selected;
                  return;
                }
                if(!seen.some(label=>label.includes('Rules Committee recommends H.Res. 1691')))
                  throw new Error('Cold load skipped a recorded action on the way to the latest event');
                await new Promise(resolve=>setTimeout(resolve,100)); // Let the iframe resize and dialog focus settle.
                const viewport=doc.querySelector('.flow-scroll');
                for(let i=0;i<4;i++)doc.querySelector('#board-plus').click();
                viewport.scrollLeft+=85;
                viewport.scrollTop+=45;
                const getCamera=()=>[doc.querySelector('#board-scale').textContent,viewport.scrollLeft,viewport.scrollTop];
                const camera=JSON.stringify(getCamera());
                if(doc.querySelector('#board-fit').getAttribute('aria-pressed')!=='false')
                  throw new Error('Camera regression requires a manually zoomed board');
                const assertCamera=()=>{if(JSON.stringify(getCamera())!==camera)
                  throw new Error('Timeline moved the camera: '+camera+' to '+JSON.stringify(getCamera()));};
                let cameraDrift=false;
                const cameraWatch=setInterval(()=>{cameraDrift ||= JSON.stringify(getCamera())!==camera;},16);

                seen.length=0;
                doc.querySelector('#replay-prev').click();
                const previous=current();
                assertCamera();
                if(!previous.includes('Senate receives the House funding rewrite'))throw new Error('Previous must land on the immediately preceding event on Dec. 9');
                const exiting=doc.querySelector('[data-badge-exit="event:organ-senate-stopgap-cloture-filed"]');
                const exit=exiting?.getAnimations()[0];
                const phases=exit?.effect.getKeyframes().map(({transform,opacity})=>[transform,opacity]);
                if(JSON.stringify(phases)!==JSON.stringify([['scale(1)','1'],['scale(2)','1'],['scale(0.06)','1']]) ||
                   !exiting.inert || exiting.hasAttribute('data-board-mark-id'))
                  throw new Error('On Previous, the motion badge must double at full opacity, then shrink in place');
                const puff=doc.querySelector('[data-badge-burst-effect="event:organ-senate-stopgap-cloture-filed"]');
                const burst=puff?.getAnimations()[0];
                if(!burst||burst.effect.getTiming().delay!==exit.effect.getComputedTiming().endTime||
                   !puff.src.includes('comic-burst.png')||puff.alt!=='')
                  throw new Error('The wordless burst must begin at the end of the shrink');
                const receivedTrain=doc.querySelector('[data-board-mark-id="bill:organ"]');
                if(receivedTrain?.dataset.boardNode!=='senate-floor-access'||receivedTrain.getAnimations().length)
                  throw new Error('The bill stays in the Senate when only the cloture filing is rewound');
                exit.finish();

                await new Promise(resolve=>setTimeout(resolve,2500));
                if(current()!==previous||seen.some(label=>label!==previous))throw new Error('Previous queued extra actions');
                seen.length=0;
                doc.querySelector('#replay-next').click();
                if(current()!==selected)throw new Error('Next must return to the single following event');
                await new Promise(resolve=>setTimeout(resolve,2500));
                if(current()!==selected||seen.some(label=>label!==selected))throw new Error('Next queued extra actions');
                assertCamera();
                clearInterval(cameraWatch);
                if(cameraDrift)throw new Error('Timeline moved the camera during manual stepping');
                const dec8=[...picker.options].find(o=>o.dataset.kind==='recorded'&&o.textContent.includes('Dec 8'));
                picker.value=dec8.value;
                picker.dispatchEvent(new frame.contentWindow.Event('change'));
                seen.length=0;
                const tick=[...doc.querySelectorAll('#replay-ticks button.replay-tick')].find(t=>
                  t.querySelector('.replay-tick-label')?.textContent==='Dec 9'&&!t.hidden);
                if(!tick)throw new Error('Missing Dec. 9 timeline date button');
                tick.click();
                if(current()!==selected||doc.querySelector('.approval-flow').getAnimations({subtree:true}).length)
                  throw new Error('A forward date click must show the last recorded event without animation');
                await new Promise(resolve=>setTimeout(resolve,350));
                if(seen.some(label=>label!==selected))throw new Error('A date click queued another stop');
                picker.value=dec8.value;
                picker.dispatchEvent(new frame.contentWindow.Event('change'));
                seen.length=0;
                const play=doc.querySelector('#replay-today');
                const jumpWidth=play.getBoundingClientRect().width;
                if(play.textContent!=='Jump to today') throw new Error('Earlier days must offer Jump to today');
                play.click();
                if(current()!==selected||doc.querySelector('.approval-flow').getAnimations({subtree:true}).length)
                  throw new Error('Jump to today must show the last event straight away without animation');
                if(play.textContent!=='Replay day'||play.getBoundingClientRect().width!==jumpWidth)
                  throw new Error('The Today button must change its label without changing width');
                if(doc.querySelector('#board-fit').getAttribute('aria-pressed')!=='true')
                  throw new Error('Jump to today must fit the board immediately');
                const todayButton=doc.querySelector('#replay-today');
                frame.contentWindow.setFixtureDay('2026-12-10');
                doc.dispatchEvent(new frame.contentWindow.Event('visibilitychange'));
                todayButton.click();
                const hasEyes=id=>!!doc.querySelector('[data-board-mark-id="'+id+'"] > .bill-watch-flag');
                if(!current().includes('Senate receives H.Con.Res. 128'))
                  throw new Error('Jump to a new Today must show its last recorded event');
                const activeEyes=['bill:ndaa-compromise','event:ndaa-11244-new-rules-meeting',
                  'event:organ-senate-stopgap-cloture-scheduled','event:iran-funding-draft'];
                if(!activeEyes.every(hasEyes)||['piece:sec219','piece:sec618','piece:sec622',
                  'event:house-funding-substitute-1520','event:iran-house-cutoff-draft','event:fia-conditional-attachment',
                  'event:organ-senate-stopgap-cloture-filed','event:ndaa-11244-rule-recommended'].some(hasEyes))
                  throw new Error('The current board should prioritize pending decisions, not older watch flags');
                const iranVote=doc.querySelector('[data-board-mark-id="event:iran-withdrawal-house-passed"]');
                if(iranVote?.dataset.edgeDock!=='4H.1'||iranVote.dataset.boardNode!=='house-pass-version')
                  throw new Error('H.Con.Res. 126 vote belongs under House passes this version');
                const scheduledOrgan=doc.querySelector('[data-board-mark-id="event:organ-senate-stopgap-cloture-scheduled"]');
                const filedOrgan=doc.querySelector('[data-board-mark-id="event:organ-senate-stopgap-cloture-filed"]');
                if(scheduledOrgan?.dataset.boardNode!=='senate-floor-access' ||
                    scheduledOrgan.offsetTop!==filedOrgan?.offsetTop ||
                    scheduledOrgan.offsetLeft<filedOrgan.offsetLeft+filedOrgan.offsetWidth)
                  throw new Error('The upcoming Organ vote must follow the filing on the same 3S train');
                const archived=[...picker.options].find(o=>o.textContent.includes('Senate files to end debate'));
                picker.value=archived.value;
                picker.dispatchEvent(new frame.contentWindow.Event('change'));
                if(!['piece:sec219','piece:sec618','event:house-funding-substitute-1520'].every(hasEyes)||
                    hasEyes('event:organ-senate-stopgap-cloture-filed'))
                  throw new Error('Historical replay must preserve the old watch flags');
                frame.contentWindow.setFixtureDay('2026-12-13');
                doc.dispatchEvent(new frame.contentWindow.Event('visibilitychange'));
                todayButton.click();
                if(picker.selectedOptions[0].dataset.kind!=='today'||play.textContent!=='Replay day'||!play.title.includes('latest recorded day'))
                  throw new Error('On quiet days the Play button must have no date in its label');
                for(const id of ['forecast-select','replay-mobile-date'])
                  if(doc.getElementById(id).selectedOptions[0].textContent!=='Today · Sun, Dec 13 · 7:00 a.m. ET')
                    throw new Error('The calendar-only Today row shows the current Eastern time');
                frame.contentWindow.setFixtureDay('2026-12-13','12:01:00');
                doc.dispatchEvent(new frame.contentWindow.Event('visibilitychange'));
                for(const id of ['forecast-select','replay-mobile-date'])
                  if(doc.getElementById(id).selectedOptions[0].textContent!=='Today · Sun, Dec 13 · 7:01 a.m. ET')
                    throw new Error('The Today clock should update without changing the selected date');
                // A schedule can stay on an earlier frame, but the recorded
                // result replaces it in both menus and the playable timeline.
                for(const id of ['forecast-select','replay-mobile-date'])
                  if([...doc.getElementById(id).options].some(o=>
                    o.dataset.kind==='scheduled'&&o.textContent.includes('Senate vote on ending debate')))
                    throw new Error('Resolved Organ schedule must not remain a Jump to stop');
                const dec11Ticks=[...doc.querySelectorAll('#replay-ticks .replay-tick:not([hidden])')].filter(t=>
                  t.querySelector('.replay-tick-label')?.textContent==='Dec 11');
                if(dec11Ticks.length!==1)
                  throw new Error('Dec. 11 should show one timeline marker, not a second marker for the completed vote');
                const announcement=doc.querySelector('#replay-announcement');
                const slider=doc.querySelector('#replay-scrubber');
                const mobile=doc.querySelector('#replay-mobile-date');
                const selection=()=>JSON.stringify([picker.value,mobile.value,slider.value,slider.getAttribute('aria-valuetext'),
                  todayButton.getAttribute('aria-pressed'),[...doc.querySelectorAll('#replay-ticks [aria-current]')].map(t=>t.textContent)]);
                const verifyLatestPreview=async()=>{
                  const pinned=selection(), frames=[];
                  const observe=new frame.contentWindow.MutationObserver(()=>{
                    frames.push({message:announcement.textContent,selection:selection()});
                  });
                  observe.observe(announcement,{childList:true,subtree:true});
                  play.click();
                  const final=()=>announcement.textContent.startsWith('Playing latest activity')&&
                    announcement.textContent.includes('President signs H.R. 1520 into law');
                  await until(final,'quiet-day final record');
                  const signature=doc.querySelector('[data-board-mark-id="event:organ-stopgap-signed"]');
                  const organ=doc.querySelector('[data-board-mark-id="bill:organ"]');
                  if(signature?.dataset.boardNode!=='signed'||organ?.dataset.boardNode!=='signed'||
                    doc.querySelector('#flow-enrolled').classList.contains('replay-trail'))
                    throw new Error('Signing moves Organ to Becomes law without inventing an enrolled-print event');
                  await until(()=>!announcement.textContent.startsWith('Playing latest activity'),'quiet-day board restoration');
                  observe.disconnect();
                  if(selection()!==pinned||frames.some(f=>f.selection!==pinned)||
                     !frames.some(f=>f.message.includes('President signs H.R. 1520 into law'))||
                     frames.some(f=>f.message.startsWith('Playing latest activity')&&f.message.includes('82–14')))
                    throw new Error('Quiet Today should replay the latest recorded day only, without moving selection');
                };
                await verifyLatestPreview();
                picker.value=dec8.value;
                picker.dispatchEvent(new frame.contentWindow.Event('change'));
                if(play.textContent!=='Jump to today') throw new Error('Historical view must offer Jump to today');
                play.click();
                if(picker.selectedOptions[0].dataset.kind!=='today') throw new Error('Jump must select even a quiet Today');
                await verifyLatestPreview();
                frame.contentWindow.setFixtureDay('2026-12-09');
                doc.dispatchEvent(new frame.contentWindow.Event('visibilitychange'));
                // Test the painted rail and count hit targets from the
                // immediately preceding stop; instant multi-day jumps are
                // covered in the Custody motion fixture.
                const selectBeforeNov20=()=>{
                  const prior=[...picker.options].find(o=>o.textContent.includes('Senate passes the amended H.R. 1520'));
                  if(!prior)throw new Error('Missing Nov. 19 predecessor fixture');
                  picker.value=prior.value;
                  picker.dispatchEvent(new frame.contentWindow.Event('change'));
                };
                selectBeforeNov20();
                const rail=doc.querySelector('#replay-scrubber');
                const nov20=[...doc.querySelectorAll('#replay-ticks button.replay-tick')].find(t=>
                  t.querySelector('.replay-tick-label')?.textContent==='Nov 20'&&!t.hidden);
                if(!nov20)throw new Error('Missing Nov. 20 marker fixture');
                const anchor=nov20.getBoundingClientRect().left+nov20.clientLeft+parseFloat(nov20.style.getPropertyValue('--tick-x'));
                const y=rail.getBoundingClientRect().top+rail.getBoundingClientRect().height/2;
                const win=frame.contentWindow;
                const point={bubbles:true,cancelable:true,clientX:anchor,clientY:y,button:0,
                  pointerType:'mouse',pointerId:26};
                rail.dispatchEvent(new win.PointerEvent('pointerdown',{...point,buttons:1}));
                win.dispatchEvent(new win.PointerEvent('pointerup',{...point,buttons:0}));
                rail.dispatchEvent(new win.MouseEvent('click',{...point,detail:1}));
                const markerSelection=current();
                if(!markerSelection.includes('Nov 20')||!markerSelection.includes('House receives the Senate amendment'))
                  throw new Error('The Nov. 20 rail marker must select the Nov. 20 event');
                selectBeforeNov20();
                nov20.querySelector('.replay-event-count').click();
                if(current()!==markerSelection)throw new Error('The count bubble and rail mark must select the same date');
                observer.disconnect();
                const go=label=>{
                  const choice=[...picker.options].find(o=>o.textContent.includes(label));
                  if(!choice)throw new Error('Missing Jump to choice for '+label);
                  picker.value=choice.value;
                  picker.dispatchEvent(new frame.contentWindow.Event('change'));
                };
                  go('House publishes FY2027 NDAA draft as H.R. 11244');
                  go('House Rules Committee meeting on H.R. 11244');
                  const movingNdaa=doc.querySelector('[data-board-mark-id="bill:ndaa-compromise"]');
                  const newMeeting=doc.querySelector('[data-board-mark-id="event:ndaa-11244-rules"]');
                  const ndaaTiming=movingNdaa?.getAnimations()[0]?.effect.getTiming();
                  const meetingAnimation=newMeeting?.getAnimations()[0];
                  if(!ndaaTiming || !meetingAnimation || movingNdaa.dataset.motion!=='route' ||
                     meetingAnimation.effect.getTiming().delay<ndaaTiming.delay+ndaaTiming.duration ||
                     meetingAnimation.effect.getKeyframes()[0].opacity!=='0')
                    throw new Error('New Rules meeting badge must stay hidden until the defense bill lands');
                  go('Senate reschedules H.R. 2913');
                  for(const id of ['ndaa-11244-rules','senate-2913-cloture']){
                    if(!doc.querySelector('[data-board-mark-id="event:'+id+'"]')||doc.querySelector('[data-badge-exit="event:'+id+'"]'))
                      throw new Error('Unrelated actions must not retire '+id);
                  }
                  go('Rules Committee recommends H.Res. 1691');
                  if(!doc.querySelector('[data-board-mark-id="event:ndaa-11244-rules"]')||
                     !doc.querySelector('[data-board-mark-id="event:ndaa-11244-rule-recommended"]'))
                    throw new Error('Keep the Rules meeting beside the subsequent recommendation');
                  go('Senate reschedules H.R. 2913');
                  go('House approved its funding rewrite of H.R. 1520');
                  const approval=doc.querySelector('[data-board-mark-id="event:organ-house-stopgap-approved"]');
                  const label=doc.querySelector('[data-edge-code="4H.1"]');
                  const houseBill=doc.querySelector('[data-board-mark-id="bill:organ"]');
                  const funding=doc.querySelector('[data-board-mark-id="event:house-funding-substitute-1520"]');
                  if (!approval || !label || approval.dataset.edgeDock!=='4H.1' ||
                      Math.abs(approval.offsetLeft+approval.offsetWidth/2-label.offsetLeft-label.offsetWidth/2)>1 ||
                      approval.offsetTop < label.offsetTop+label.offsetHeight)
                    throw new Error('H.Res. 1689 ballot is not centered under the House passage edge label');
                  const timing=el=>el?.getAnimations()[0]?.effect.getTiming();
                  const vote=timing(approval), bill=timing(houseBill), text=timing(funding);
                  if (!vote || !bill || !text || vote.delay!==0 || bill.delay<vote.duration ||
                      bill.delay!==text.delay || bill.duration!==text.duration ||
                      houseBill.dataset.motion!=='route' || funding.dataset.motion!=='route')
                    throw new Error('The ballot must land first, then bill and funding badges must move together');
                  go('Original text of S. 4615');
                  go('Senate Intelligence Committee votes 14–3');
                  const intelligence=doc.querySelector('[data-board-mark-id="bill:intel"]');
                  const sect=doc.querySelector('[data-board-mark-id="piece:sec622"]');
                  const committee=doc.querySelector('[data-board-mark-id="event:intel-bill-committee-vote"]');
                  const committeeTiming=timing(committee), intelligenceTiming=timing(intelligence), sectionTiming=timing(sect);
                  if (intelligence?.dataset.boardNode!=='senate-committee' || sect?.dataset.boardNode!=='senate-committee' ||
                      intelligence.dataset.motion!=='route' || sect.dataset.motion!=='route' ||
                      !committeeTiming || !intelligenceTiming || !sectionTiming ||
                      intelligenceTiming.delay<committeeTiming.duration || sectionTiming.delay!==intelligenceTiming.delay ||
                      sectionTiming.duration!==intelligenceTiming.duration)
                    throw new Error('S. 4615 and §622 must glide together after the committee vote lands');
                  const parkedOrgan=doc.querySelector('[data-board-mark-id="bill:organ"]');
                  const committeePole=doc.querySelector('#flow-senate-committee .board-badge-pole');
                  const room=timing(parkedOrgan), poleRoom=timing(committeePole);
                  if(!room || !poleRoom || room.delay<committeeTiming.duration ||
                     poleRoom.delay!==room.delay || intelligenceTiming.delay<room.delay+room.duration ||
                     intelligenceTiming.delay<poleRoom.delay+poleRoom.duration)
                    throw new Error('The occupied Senate committee row and pole must make room before S. 4615 departs');
                  go('Original text of S. 4784');
                  go('Senate committee reports defense bill');
                  const incomingBill=doc.querySelector('[data-board-mark-id="bill:senate"]');
                  const incomingSection=doc.querySelector('[data-board-mark-id="piece:sec1217"]');
                  const arriving=[timing(incomingBill),timing(incomingSection)];
                  const floorPole=doc.querySelector('#flow-senate-floor-access .board-badge-pole');
                  const extending=timing(floorPole);
                  if(arriving.some(value=>!value)||!extending||
                     extending.delay<Math.max(...arriving.map(x=>x.delay+x.duration)))
                    throw new Error('The 3S pole must not extend toward S. 4784 or §1217 until they finish docking');


                  const falseReferral=[...doc.querySelectorAll('.flow-link.replay-trail')]
                    .some(e=>e.textContent.includes('Senate committee referral'));
                  if (falseReferral) throw new Error('Visual movement must not invent a committee referral');
                  const actInputs=[...doc.querySelectorAll('#act-filter input')];
                  for(const input of actInputs)if(input.checked!==(input.value==='Organ'))input.click();
                  go('House agrees to H.Con.Res. 128');
                  for(const id of ['forecast-select','replay-mobile-date']){
                    const offAct=[...doc.getElementById(id).options].filter(o=>o.dataset.kind!=='today'&&o.dataset.actScope!=='Organ'&&!(o.dataset.actColor==='neutral'&&/Senators publish the Iran|Rep. Pat Ryan publishes/.test(o.textContent)));
                    if(offAct.length)throw new Error('Organ-only menu contains another Act: '+offAct[0].textContent);
                  }
                  if(!doc.querySelector('[data-board-mark-id="event:organ-house-enrollment-correction"]'))
                    throw new Error('Choosing the enrollment correction must display its matching Organ badge');
                  // Once the result is public, revisiting the correction must
                  // not resurrect the earlier vote schedule or animate it.
                  frame.contentWindow.setFixtureDay('2026-12-13');
                  doc.dispatchEvent(new frame.contentWindow.Event('visibilitychange'));
                  go('Senate files to end debate');
                  go('House agrees to H.Con.Res. 128');
                  if(doc.querySelector('[data-board-mark-id="event:organ-senate-stopgap-cloture-scheduled"]'))
                    throw new Error('Do not animate or dock a resolved schedule during the separate correction step');
                  const correction=()=>doc.querySelector('[data-board-mark-id="event:organ-house-enrollment-correction"]');
                  const arrivesAtOrgan=()=>{
                    const badge=correction(),frames=badge?.getAnimations()[0]?.effect.getKeyframes();
                    const start=frames?.[0]?.transform,finish=frames?.at(-1)?.transform;
                    return badge?.dataset.boardNode==='senate-floor-access'&&badge.dataset.motion==='arrival'&&
                      Number(start?.split('scale(')[1]?.split(')')[0])>2&&finish?.includes('scale(1)');
                  };
                  if(!arrivesAtOrgan())throw new Error('The correction should enter from the foreground and land on the Organ train');
                  doc.querySelector('#replay-prev').click();
                  if(correction())throw new Error('The title correction must not be present before its recorded action');
                  doc.querySelector('#replay-next').click();
                  if(!arrivesAtOrgan())throw new Error('Replaying the correction should repeat the same foreground entrance to the Organ train');
                  doc.querySelector('#replay-next').click();
                  if(!current().includes('Senate receives H.Con.Res. 128'))
                    throw new Error('Next opens the distinct documented receipt before the next Organ vote');
                  doc.querySelector('#replay-next').click();
                  if(!current().includes('85–14'))
                    throw new Error('The separate receipt does not replace the next Organ vote');
                  {
                    const boardMark=id=>doc.querySelector('[data-board-mark-id="'+id+'"]');
                    const eventMark=id=>boardMark('event:'+id);
                    const debate=()=>eventMark('organ-senate-stopgap-cloture-passed');
                    const budget=()=>eventMark('organ-senate-stopgap-budget-waiver');
                    const motionOf=badge=>badge?.getAnimations()[0];
                    const bill=()=>boardMark('bill:organ');
                    const fundingCar=()=>eventMark('house-funding-substitute-1520');
                    const assertSpacedTrain=(badges,description)=>{
                      const journey=badges.map(motionOf);
                      const timings=journey.map(a=>a?.effect.getTiming());
                      if(timings.some(t=>!t||t.delay!==timings[0].delay||t.duration!==timings[0].duration))
                        throw new Error(description+' badges must share a departure and arrival');
                      for(const fraction of [0,.14,.25,.33,.45,.6,.75,.88,.99]){
                        for(const [i,a] of journey.entries()){
                          a.pause();
                          a.currentTime=timings[i].delay+timings[i].duration*fraction;
                        }
                        const bounds=badges.map(b=>b.getBoundingClientRect());
                        if(bounds.some((box,i)=>i>0&&(box.left<bounds[i-1].right-.35||
                           Math.abs((box.top+box.height/2)-(bounds[i-1].top+bounds[i-1].height/2))>2)))
                          throw new Error(description+' badges overlap or separate on the turn at '+fraction);
                      }
                      for(const a of journey)a.finish();
                    };
                    if(motionOf(correction())||parseFloat(debate().style.left)<=parseFloat(correction().style.left))
                      throw new Error('The debate vote must append without shifting the title correction');
                    // The newer evidence-only stops do not move the legacy train.
                    for(let i=0;i<6&&!current().includes('70–25');i++){
                      doc.querySelector('#replay-next').click();
                      if(!current().includes('70–25')&&bill().dataset.boardNode!=='senate-floor-access')
                        throw new Error('Evidence-only stops cannot move the stopgap');
                    }
                    if(!current().includes('70–25')||motionOf(correction())||
                       parseFloat(budget().style.left)<=parseFloat(debate().style.left))
                      throw new Error('The budget waiver must append after both the correction and the debate vote');
                    doc.querySelector('#replay-next').click();
                    if(!current().includes('82–14')||correction().dataset.motion!=='route'||
                       debate().dataset.boardNode!=='senate-floor-access'||budget().dataset.boardNode!=='senate-floor-access')
                      throw new Error('Only final acceptance moves the bill and its attached documents, not the preceding votes');
                    const acceptance=eventMark('organ-senate-stopgap-concurred');
                    if(!motionOf(acceptance)||motionOf(bill()).effect.getTiming().delay<motionOf(acceptance).effect.getTiming().duration)
                      throw new Error('The acceptance ballot must land before any car moves');
                    assertSpacedTrain([bill(),fundingCar(),correction()],'Accepting the House text');
                    doc.querySelector('#replay-prev').click();
                    assertSpacedTrain([bill(),fundingCar(),correction()],'Rewinding from the acceptance');
                    go('House approved its funding rewrite');
                    doc.querySelector('#replay-next').click();
                    if(!current().includes('Senate receives the House funding rewrite'))
                      throw new Error('House approval should lead to the next scoped Senate action');
                    assertSpacedTrain([bill(),fundingCar()],'House to Senate');
                  }
                  go('House agrees to H.Con.Res. 128');
                  correction().click();
                  const titlePane=doc.querySelector('#evidence-dialog[open]');
                  const titleSources=[...titlePane.querySelectorAll('a[href]')].map(a=>a.href);
                  if(!titlePane.textContent.includes('changes only the formal title')||
                     !titlePane.textContent.includes('Senate agreed to the same resolution')||
                     !titlePane.textContent.includes('on Dec. 11, 2026')||
                     titlePane.textContent.includes('are not verified')||
                     !titleSources.some(url=>url.includes('BILLS-119hconres128eh.htm'))||
                     !titleSources.some(url=>url.includes('CREC-2026-12-10-pt1-PgH6849-2.htm'))||
                     !titleSources.some(url=>url.endsWith('/friday-december-11-2026/'))||
                     titleSources.some(url=>url.includes('/Home/ViewFloorActions')))
                    throw new Error('Title correction should explain the verified change and point to exact dated records');
                  doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                  go('Senate waives the budget objection');
                  doc.querySelector('[data-board-mark-id="event:organ-senate-stopgap-budget-waiver"]').click();
                  const votePane=doc.querySelector('#inspector');
                  const sentence='This removed the budget objection.';
                  if(votePane.textContent.split(sentence).length!==2||
                     !votePane.querySelector('a[href$="vote_119_2_00304.htm"]')||
                     !votePane.textContent.includes('70 yes, 25 no'))
                    throw new Error('Show one explanation and the direct official tally and voters');
                  doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                  const historicalSchedule=doc.createElement('button');
                  historicalSchedule.dataset.event='senate-2913-rescheduled';
                  doc.body.append(historicalSchedule);
                  historicalSchedule.click();
                  if(!doc.querySelector('#evidence-dialog[open] #inspector h2')?.textContent.includes('reschedules H.R. 2913')||
                     !doc.querySelector('#inspect-crumbs [data-event="lex-hr2913"]'))
                    throw new Error('The historical Ukraine schedule needs a working pane and bill breadcrumb');
                  doc.querySelector('#evidence-dialog [data-close-evidence]').click();
                  historicalSchedule.dataset.event='person-meeks';
                  historicalSchedule.click();
                  if(!doc.querySelector('#evidence-dialog[open] #inspector h2')?.textContent.includes('Meeks')||
                     !doc.querySelector('#inspector a[href="tel:+12022253461"]'))
                    throw new Error('The Gregory Meeks pane needs to open and show his official phone');
                  document.body.dataset.latest='pass';
                } catch(error) { document.body.dataset.latest=error.message; }
              };
              frame.src = 'current-explorer.html?board=legacy';
            </script>''')

            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=dist)) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    result = subprocess.run([
                        CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
                        "--force-prefers-reduced-motion", "--virtual-time-budget=8000",
                        "--user-data-dir=" + str(root / "chrome-current"), "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/forecast-current.html",
                    ], capture_output=True, text=True, timeout=45, check=True)
                    current_body = re.search(r"<body[^>]*>", result.stdout)
                    self.assertIn('data-result="pass"', current_body.group() if current_body else result.stdout)
                    result = subprocess.run([
                        CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
                        "--virtual-time-budget=90000",
                        "--user-data-dir=" + str(root / "chrome-latest"), "--dump-dom",
                        f"http://127.0.0.1:{server.server_port}/latest-board.html",
                    ], capture_output=True, text=True, timeout=45, check=True)
                    latest_body = re.search(r"<body[^>]*>", result.stdout)
                    self.assertIn('data-latest="pass"', latest_body.group() if latest_body else result.stdout)
                    for query, motion_flags in (("", ["--force-prefers-reduced-motion"]), ("?motion", [])):
                        with self.subTest(motion=bool(query)):
                            result = subprocess.run([
                                CHROME, "--headless", "--disable-gpu", "--no-first-run",
                           *analytics_browser_flags(),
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
