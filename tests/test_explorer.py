import json
import re
import tempfile
import unittest
from datetime import date
from pathlib import Path
from shutil import copytree

from scripts.build_site import build

ROOT = Path(__file__).resolve().parents[1]

class ExplorerTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((ROOT / "watch/data.json").read_text())

    def test_events_and_sources_are_consistent(self):
        lanes = {lane[0] for lane in self.data["lanes"]}
        events = {row["id"]: row for row in self.data["events"]}
        future = {row["id"]: row for row in self.data["next"]}
        terms = set(self.data["terms"])
        self.assertEqual(len(events) + len(future), len(set(events) | set(future)))
        for row in [*events.values(), *future.values()]:
            self.assertTrue(row["actor"] and row["authorship"])
            self.assertTrue(all(url.startswith("https://") for _, url in row["sources"]))
            self.assertLessEqual(set(row["terms"]), terms)
            self.assertLessEqual(set(re.findall(r"\[\[([\w-]+)", " ".join(row[key] for key in ("fact", "why", "means", "authorship")))), terms | set(self.data["people"]))
            if "authorEntity" in row:
                self.assertIn(row["authorEntity"], terms | set(self.data["people"]))
        for row in events.values():
            if row.get("timeline", True):
                self.assertIn(row["lane"], lanes)
            if "date" in row:
                if row.get("scheduled"):
                    self.assertGreater(date.fromisoformat(row["date"]), date.fromisoformat(self.data["asOf"]))
                    self.assertTrue("Scheduled" in row["status"] or "Statutory" in row["status"])
                else:
                    self.assertLessEqual(date.fromisoformat(row["date"]), date.fromisoformat(self.data["asOf"]))
            else:
                self.assertLess(date.fromisoformat(row["start"]), date.fromisoformat(row["end"]))
                self.assertEqual(row["actor"], "Flock Congress")
                if "parent" in row:
                    parent = events[row["parent"]]
                    self.assertLessEqual(parent["start"], row["start"])
                    self.assertGreaterEqual(parent["end"], row["end"])
        for row in future.values():
            self.assertFalse({"date", "start", "end"}.intersection(row))
            self.assertIn("no official date", row["status"])
            if "forecast" in row:
                self.assertLess(date.fromisoformat(row["forecast"]["start"]), date.fromisoformat(row["forecast"]["end"]))
                self.assertTrue(row["forecast"]["recheck"])
        for a, b, relation, explanation, label in self.data["edges"]:
            for node in (a, b):
                self.assertIn(node, set(events) | set(future))
            self.assertIn(relation, {"version", "reference", "related", "watch"})
            self.assertTrue(explanation)
            self.assertLessEqual(set(re.findall(r"\[\[([\w-]+)", explanation)), terms)
            self.assertTrue(label)

    def test_replay_tracks_only_documented_defense_bill_actions(self):
        records = {event["id"]: event for event in self.data["events"]}
        replay = self.data["replay"]
        dates = []
        for step in replay:
            group = [records[key] for key in step["records"]]
            self.assertEqual(1, len({event["date"] for event in group}))
            dates.append(group[0]["date"])
            for event in group:
                self.assertTrue(event["sources"])
                self.assertTrue(event["processLink"]["nodes"])
                self.assertFalse(event.get("scheduled", False))
        self.assertEqual(dates, sorted(dates))
        self.assertEqual({"house", "senate"}, set(replay[1]["chipStatus"]))
        self.assertEqual(replay[1]["chipStatus"]["senate"]["record"], "senate-bill")
        by_record = {id_: step for step in replay for id_ in step["records"]}
        self.assertEqual(by_record["house-passed"]["chipStatus"]["house"]["record"], "house-passed")
        for step in replay:
            for version in step.get("chipStatus", {}).values():
                self.assertIn(version["record"], step["records"])
                expected_node = version.get("node", "senate" if version["label"].startswith("S.") else "house")
                self.assertIn(expected_node, records[version["record"]]["processLink"]["nodes"])
        self.assertEqual(["removal-letter"], by_record["removal-letter"]["records"])
        self.assertNotIn("chipStatus", by_record["removal-letter"])
        self.assertEqual(replay[0]["pieceMoves"]["sec622"]["node"], "senate")
        self.assertNotIn("node", by_record["removal-letter"]["pieceMoves"]["sec219"])
        self.assertTrue(by_record["removal-letter"]["pieceMoves"]["sec618"]["proposal"])
        self.assertIn("Annual reporting", by_record["luna-edits"]["pieceMoves"]["sec219"]["changes"])
        self.assertEqual(by_record["house-passed"]["pieceMoves"]["sec219"]["node"], "house-pass-version")

    def test_replay_evidence_clusters_preserve_bill_and_proposal_identity(self):
        colors = self.data["billColors"]
        self.assertEqual({"house", "senate", "intel"}, set(colors))
        pieces = self.data["replayPieces"]
        evidence = self.data["replayEvidence"]
        board = self.data["replay"]
        self.assertEqual("S. 4615", board[0]["chipStatus"]["intel"]["label"])
        self.assertEqual("intel", pieces["sec622"]["billColor"])
        self.assertEqual("proposal", pieces["sec618"]["billColor"])
        self.assertEqual(["S. 4615", "Title VI"], [crumb[0] for crumb in pieces["sec622"]["hierarchy"]])
        self.assertIn("bill number and draft unverified", pieces["sec618"]["hierarchy"][0][0])
        self.assertEqual("Title unverified", pieces["sec618"]["hierarchy"][1][0])
        self.assertEqual("sec622", pieces["sec618"]["relatedPiece"])
        self.assertEqual("letter", evidence["removal-letter"]["icon"])
        arrows = {edge["code"]: edge for edge in self.data["process"]["edges"]}
        letter_edge = arrows[evidence["removal-letter"]["edge"]]
        self.assertEqual(("senate", "revise", "Senators’ letter: ask for edits"),
                         (letter_edge["from_"], letter_edge["to"], letter_edge["label"]))
        vote_edge = arrows[evidence["house-passed"]["edge"]]
        self.assertEqual(("house", "house-pass-version"), (vote_edge["from_"], vote_edge["to"]))
        self.assertEqual({"sec219", "sec1217", "sec618"}, set(evidence["removal-letter"]["pieces"]))
        visible = set()
        for stop in board:
            visible.update(stop.get("pieceMoves", {}))
            for color, version in stop.get("chipStatus", {}).items():
                self.assertEqual(colors[color]["label"], version["label"])
            for record in stop["records"]:
                if record not in evidence:
                    self.assertIn(record, {"senate-6574", "iran-funding-draft", "iran-draft-added-to-board"})
                    continue
                refs = evidence[record]
                self.assertTrue(refs["pieces"])
                self.assertLessEqual(set(refs["pieces"]), visible)
                self.assertLessEqual({pieces[part]["billColor"] for part in refs["pieces"]}, set(colors) | {"proposal"})
        self.assertEqual({ref["icon"] for ref in evidence.values()}, {"letter", "amendment", "vote", "draft", "handoff"})

    def test_letter_scopes_share_a_source_and_preserve_distinct_provisions(self):
        mapping = self.data["letterRequests"]["removal-letter"]
        pieces = self.data["replayPieces"]
        evidence = self.data["replayEvidence"]["removal-letter"]
        self.assertEqual(set(evidence["pieces"]), set(mapping["requests"]))
        self.assertTrue(mapping["source"].endswith("#page=2"))
        self.assertTrue(all("out of the final FY2027 defense bill" in text for text in mapping["requests"].values()))
        self.assertEqual(3, len({pieces[id_]["billColor"] for id_ in mapping["requests"]}))
        self.assertNotIn("sec622", mapping["requests"])
        self.assertEqual("sec622", mapping["crossReferences"]["sec618"][0]["piece"])

    def test_legislative_panes_disambiguate_versions_and_references(self):
        terms = self.data["terms"]
        self.assertNotEqual(terms["sec618"]["url"], terms["sec618-published"]["url"])
        self.assertIn("sending and receiving objects", terms["sec618-published"]["definition"])
        self.assertIn("sec622", terms["sec618-published"]["related"])
        self.assertIn("[[sec618-amdt6574|July amendment to S. 4784]]", self.data["replayPieces"]["sec618"]["namespaceNote"])
        self.assertNotEqual(terms["sec618"]["url"], terms["sec618-amdt6574"]["url"])
        for term in terms.values():
            self.assertLessEqual(set(term.get("related", [])), set(terms))
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("addLegislativeLinks(inspector,id,scope)", js)
        self.assertIn("addLegislativeLinks(guide)", js)
        self.assertIn("updateBillFilters()", js)
        self.assertIn("group.hidden=!billInScope(key)", js)
        self.assertIn("addBillKey('proposal','§618','LETTER REFERENCE'", js)
        self.assertIn("if(key===packageForecast.color)item.dataset.event=prediction?.packageRoute", js)

    def test_combined_package_is_forecast_only(self):
        package = self.data["packageForecast"]
        self.assertEqual(package["bill"], "H.R. 2913")
        self.assertEqual((package["originAct"], package["destinationAct"]), ("NDAA", "CR"))
        self.assertIn(package["procedureRecord"], {record["id"] for record in self.data["events"]})
        self.assertNotIn(package["color"], self.data["billColors"])
        self.assertNotIn(package["color"], {key for stop in self.data["replay"] for key in stop.get("chipStatus", {})})
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertEqual(js.count("packageRoute:'package-forecast-"), 2)
        self.assertIn("prediction?.packageRoute||prediction?.scheduled", js)
        self.assertIn("This is not a vote to pass the bill.", js)
        self.assertNotIn("place('forecast:package-transfer'", js)
        scheduled = next(record for record in self.data["events"] if record["id"] == "senate-2913-cloture")
        self.assertTrue(scheduled["scheduled"])
        self.assertEqual(scheduled["processLink"]["nodes"], ["senate"])


    def test_process_codes_link_to_dated_evidence(self):
        process = self.data["process"]
        nodes = {n["id"]: n for n in process["nodes"]}
        self.assertIn(process["current"], nodes)
        self.assertTrue(all(n["left"] + 255 <= process["width"] and n["top"] + 120 <= process["height"] for n in nodes.values()))
        main = ("draft", "house", "senate", "house-pass-version", "senate-pass-version", "revise", "agreed-text", "match", "president")
        self.assertEqual([nodes[id_]["code"] for id_ in main], [1, "2H", "2S", "3H", "3S", 5, 6, 7, 8])
        self.assertNotIn("intel-track", nodes)
        for node in nodes.values():
            self.assertNotRegex(node["title"] + " " + node["body"], r"S\. 4615|S\. 4784|H\.R\. 8800|FY2027|defense bill|intelligence bill")
        self.assertEqual(len(set(n["code"] for n in nodes.values())), len(nodes))
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("el('span',label,'flow-link '+kind)", js)
        self.assertNotIn("el('span',code+' · '+label,'flow-link '+kind)", js)
        edges = process["edges"]
        self.assertEqual(len(set(edge["code"] for edge in edges)), len(edges))
        for edge in edges:
            self.assertIn(edge["to"], nodes)
            self.assertRegex(edge["code"], r"^" + str(nodes[edge["from_"]]["code"]) + r"\.[1-9][0-9]*$")
        links = {e["id"]: e["processLink"] for e in self.data["events"] + self.data["next"] if e.get("processLink")}
        for ref in links.values():
            self.assertLessEqual(set(ref["nodes"]), set(nodes))
            if len(ref["nodes"]) == 1 and " · " in ref["caption"]:
                prefix = ref["caption"].split(" · ", 1)[0]
                if re.fullmatch(r"\d+[HSJ]?", prefix):
                    self.assertEqual(str(nodes[ref["nodes"][0]]["code"]), prefix)
        self.assertEqual(links["next-house"]["nodes"], ["house-edits"])
        self.assertEqual(links["next-text"]["nodes"], ["agreed-text"])
        self.assertEqual(process["current"], "revise")
        self.assertEqual(nodes["agreed-text"]["title"], "Published compromise")
        self.assertEqual(links["next-senate"]["nodes"], ["senate-edits"])
        self.assertIn("earlier", links["house-passed"]["caption"])
        self.assertEqual(links["house-passed"]["nodes"], ["house-pass-version"])
        self.assertEqual(links["intel-bill"]["nodes"], ["senate"])
        self.assertFalse(any("intel-track" in pair for pair in ((e["from_"],e["to"]) for e in edges)))
        self.assertEqual(links["house-draft"]["nodes"], ["house"])
        self.assertEqual(links["senate-bill"]["nodes"], ["senate"])
        pairs = {(e["from_"], e["to"]) for e in edges}
        self.assertTrue({("draft", "house"), ("draft", "senate"), ("house-pass-version", "senate-edits"),
                         ("senate-pass-version", "house-edits"), ("house-edits", "senate-edits"),
                         ("senate-edits", "house-edits"), ("house-edits", "revise"), ("senate-edits", "revise"),
                         ("revise", "agreed-text"),
                         ("house", "house-pass-version"), ("house-edits", "match"),
                         ("senate", "senate-pass-version"), ("senate-edits", "match"),
                         ("match", "enrolled"), ("enrolled", "president"), ("president", "veto-first"),
                         ("veto-first", "veto-second"), ("veto-second", "override")} <= pairs)
        self.assertEqual({source for source, target in pairs if target == "agreed-text"}, {"revise"})
        self.assertFalse(any(source == "agreed-text" for source, _ in pairs))
        publication = next(e for e in edges if e["to"] == "agreed-text")
        self.assertEqual(publication["tone"], "coordination")
        self.assertFalse(publication.get("bidirectional"))
        coordination = next(e for e in edges if (e["from_"], e["to"]) == ("house", "senate"))
        self.assertTrue(coordination["bidirectional"])
        self.assertEqual(coordination["tone"], "coordination")
        self.assertEqual({source for source, target in pairs if target == "match"}, {"house-edits", "senate-edits"})
        self.assertEqual({source for source, target in pairs if target == "president"}, {"enrolled"})
        self.assertEqual((nodes["house-edits"]["code"], nodes["senate-edits"]["code"]), ("4H", "4S"))
        self.assertEqual((nodes["outside-house"]["code"], nodes["outside-senate"]["code"], nodes["outside"]["code"]), ("0H", "0S", "0J"))
        self.assertNotIn(("senate", "match"), pairs)
        self.assertEqual({source for source, target in pairs if target == "senate-filibuster"}, {"senate-stop", "senate-edits"})
        self.assertIn("votes to limit debate, not votes to pass", nodes["senate-filibuster"]["context"])
        self.assertIn("discharge petition", nodes["house-stop"]["context"])
        self.assertEqual((nodes["house-stop"]["code"], nodes["senate-stop"]["code"]), ("15H", "15S"))
        outside = [e for e in edges if e["from_"].startswith("outside")]
        self.assertEqual({e["to"] for e in outside}, {"house", "senate", "revise"})
        self.assertEqual(sorted({int(re.match(r"\d+", str(n["code"]))[0]) for n in nodes.values()}), list(range(16)))
        for key, node in nodes.items():
            outgoing = [e["code"] for e in edges if e["from_"] == key]
            self.assertEqual(outgoing, [f'{node["code"]}.{i}' for i in range(1, len(outgoing)+1)])
        self.assertTrue(all(e["tone"] == "influence" for e in outside))

    def test_act_filter_and_draft_routes_preserve_evidence_identity(self):
        js = (ROOT / "watch/explorer.js").read_text()
        html = (ROOT / "watch/explorer.html").read_text()
        self.assertIn('value="NDAA" checked', html)
        self.assertIn('value="IAA" checked', html)
        self.assertIn('id="bill-guide-close"', html)
        self.assertIn("stop.prediction?['NDAA']", js)
        self.assertIn("for(const act of missing)selectedActs.add(act)", js)
        self.assertIn("show(index,false,{repaint:true,enforceActs:false})", js)
        self.assertIn("const stops=allStops.slice(1);", js)
        self.assertIn("provisionStops.indexOf(scopeStop)", js)
        self.assertIn("allStops.slice(0,allStops.indexOf(provisionStops[+match[1]])+1)", js)
        self.assertIn("version?'bill-version-'+record.id", js)

    def test_ephemeral_panes_dismiss_on_outside_click(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("actDetails.open&&!actDetails.contains(event.target)", js)
        self.assertIn("guideDetails.open&&!guideDetails.contains(event.target)", js)
        self.assertIn("dialog!==dialogBackdrop(event)", js)
        self.assertIn("if(dialog===evidenceDialog)closeEvidence()", js)

    def test_house_handoff_uses_the_same_text_on_a_later_stop(self):
        records = {event["id"]: event for event in self.data["events"]}
        replay = self.data["replay"]
        by_record = {id_: step for step in replay for id_ in step["records"]}
        passage, receipt, letter = (by_record[id_] for id_ in ("house-passed", "senate-received-house", "removal-letter"))
        self.assertEqual(passage["records"], ["house-passed"])
        self.assertEqual(letter["records"], ["removal-letter"])
        event = records[receipt["records"][0]]
        self.assertEqual(event["date"], "2026-09-14")
        self.assertEqual(event["timeEastern"], "3:03 p.m.")
        chip = receipt["chipStatus"]["house"]
        self.assertEqual(chip["textRecord"], "house-passed")
        self.assertEqual(chip["node"], "senate-edits")
        self.assertEqual(receipt["pieceMoves"]["sec219"]["node"], "senate-edits")
        edges = {edge["code"]: edge for edge in self.data["process"]["edges"]}
        evidence = self.data["replayEvidence"][event["id"]]
        self.assertFalse(evidence["showIcon"])
        edge = edges[evidence["edge"]]
        self.assertEqual((edge["from_"], edge["to"]), ("house-pass-version", "senate-edits"))

    def test_forecast_votes_follow_approval_edges_not_drafting_nodes(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("node:'house-edits',edge:'4H.3',replayKey:'separate-house-vote'", js)
        self.assertIn("node:'senate-edits',edge:'4S.3',replayKey:'separate-senate-vote'", js)
        edges = {edge["code"]: edge for edge in self.data["process"]["edges"]}
        for code in ("4H.3", "4S.3"):
            self.assertEqual(edges[code]["to"], "match")
        self.assertIn("const piece=data.replayPieces[pieceId],key=piece.billColor;", js)
        self.assertIn("day<=end;day+=86400000", js)
        self.assertIn("standaloneByDate.get(date).push(vote)", js)
        self.assertIn("prediction.votes??[prediction]", js)
        self.assertIn("forecastMarks.has(day)", js)


    def test_house_vote_metadata_matches_clerk_totals(self):
        vote = next(e["rollCall"] for e in self.data["events"] if e["id"] == "house-passed")
        self.assertEqual(vote["number"], 278)
        self.assertEqual(vote["source"], "https://clerk.house.gov/Votes/2026278")
        for key, total in {"yes": 216, "no": 212, "present": 0, "notVoting": 3}.items():
            self.assertEqual(sum(party[key] for party in vote["byParty"].values()), total)
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("if(e.rollCall)inspector.append(rollCallSummary(e.rollCall))", js)

    def test_same_day_stops_keep_whole_bill_vote_distinct_from_amendments(self):
        records = {e["id"]: e for e in self.data["events"]}
        self.assertEqual(records["luna-edits"]["date"], records["house-passed"]["date"])
        self.assertEqual(records["house-passed"]["timeEastern"], "4:37 p.m.")
        self.assertNotIn("timeEastern", records["luna-edits"])
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("historyByDay.get(offsets[index])", js)
        self.assertIn("daySelect.value=String(index)", js)
        html = (ROOT / "watch/explorer.html").read_text()
        row = html.split('class="replay-navigation-row"', 1)[1].split('id="replay-announcement"', 1)[0]
        self.assertIn('id="replay-day-select"', row)
        self.assertIn('id="replay-prev"', row)
        self.assertIn('id="forecast-select"', row)

    def test_filed_amendment_keeps_exact_scope_and_section_count(self):
        records = {e["id"]: e for e in self.data["events"]}
        event = records["senate-6574"]
        step = next(s for s in self.data["replay"] if event["id"] in s["records"])
        self.assertEqual(event["date"], "2026-07-13")
        self.assertEqual(event["processLink"]["nodes"], ["senate"])
        self.assertEqual(step["pieceMoves"]["sec618-amdt6574"]["node"], "senate")
        self.assertEqual(event["featuredSectionCodes"], [618])
        codes = [code for group in event["amendmentContents"] for code in group["codes"]]
        self.assertEqual(len(codes), len(set(codes)))
        self.assertEqual(49, len(set(codes) - set(event["featuredSectionCodes"])))
        self.assertIn("adoption not verified", event["status"].lower())
        self.assertIn("#:~:text=SEC.%20618", event["sources"][0][1])
        self.assertNotEqual(self.data["terms"]["sec618"]["url"], event["sources"][0][1])
        self.assertIn("[[bio-c001095]]", event["means"])
        self.assertIn("[[bio-w000805]]", event["means"])

    def test_legend_uses_event_order_and_current_board_positions(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("draft:'Published text',amendment:'Amendment/Proposal',letter:'Signed letter',vote:'Recorded vote'", js)
        self.assertIn("legend.append(eventLegend,billLegend)", js)
        self.assertIn("billFilterPanel.append(filterAll,badgeScroll)", js)
        self.assertIn("billLegend.append(fogButton,billFilterToggle,billFilterPanel)", js)
        self.assertIn("badgeScroll.append(group)", js)
        css = (ROOT / "watch/explorer.css").read_text()
        self.assertRegex(css, r"\.board-key-badge-scroll\{[^}]*overflow-x:auto")
        self.assertIn("placements.set(key,[flowById.get(mark.node).left,mark.y,mark.x])", js)

    def test_fog_can_be_hidden_without_clearing_the_replay_path(self):
        html = (ROOT / "watch/explorer.html").read_text()
        js = (ROOT / "watch/explorer.js").read_text()
        css = (ROOT / "watch/explorer.css").read_text()
        self.assertNotIn('id="board-fog"', html)
        self.assertIn("legendToggle('Hide fog','Show fog')", js)
        self.assertIn("legendToggle('Uncheck all','Uncheck all')", js)
        self.assertIn("flow.classList.toggle('replay-fog-hidden')", js)
        self.assertEqual(css.count(".replay-has-path:not(.replay-fog-hidden)"), 4)

    def test_board_gestures_preserve_normal_scrolling_by_default(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("let wheelZoomEnabled=false", js)
        self.assertIn("if(!event.ctrlKey&&!wheelZoomEnabled)return", js)
        self.assertIn("addEventListener('gesturechange'", js)
        self.assertIn("before.x*scale+boardPadX-anchorX", js)

    def test_replay_previous_respects_visible_order(self):
        js = (ROOT / "watch/explorer.js").read_text()
        html = (ROOT / "watch/explorer.html").read_text()
        self.assertIn("const stops=allStops.slice(1);", js)
        self.assertIn("let selected=0,rendered=false", js)
        self.assertIn("prev.disabled=index===order[0]", js)
        self.assertNotIn("Bill replay starting marker", js)
        self.assertIn('aria-label="Previous stop" disabled', html)

    def test_replay_carries_current_drafts_and_lunas_amendments(self):
        self.assertTrue(self.data["replayEvidence"]["luna-edits"]["carryWithPiece"])
        self.assertNotIn("carryWithPiece", self.data["replayEvidence"]["house-passed"])
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("publishedDrafts.set(data.replayPieces[piece].billColor,id)", js)
        self.assertIn("for(const id of publishedDrafts.values())carriedRecords.add(id)", js)
        self.assertIn("if(meta?.carryWithPiece)carriedRecords.add(id)", js)
        self.assertIn("carried:!activeRecordIds.has(id)", js)
        self.assertIn(".sort((a,b)=>evidenceOrder.get(a)-evidenceOrder.get(b))", js)

    def test_signed_letter_hint_is_not_a_link_hub(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("if(id===timeline||id===letterInfo)return [];", js)
        self.assertIn("if(id!==letterInfo)addLegislativeLinks(inspector,id,scope);", js)

    def test_letter_edge_label_counts_documents_not_envelopes(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("const letters=new Map()", js)
        self.assertIn("data.letterRequests?.[entry.record.id]?.source??entry.record.id", js)
        self.assertIn("letters.length>1", js)
        self.assertIn("group.append(icon)", js)
        self.assertEqual(len(self.data["replayEvidence"]["removal-letter"]["pieces"]), 3)

    def test_event_namespace_follows_subject_not_docked_provision(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("'house-passed':'hr8800'", js)
        self.assertIn("'luna-edits':'hr8800'", js)
        self.assertIn("termBillScopes={amend319:'hr8800',amend320:'hr8800',roll278:'hr8800'}", js)
        self.assertIn("if(eventBill)return [...numberedBillCrumbs(eventBill)", js)
        self.assertNotIn("eventPieces.length===1", js)
        self.assertNotIn("Connections and what they mean", js)
        self.assertNotIn("path.flatMap((id,index)", js)

    def test_legislative_breadcrumbs_use_document_roots(self):
        js = (ROOT / "watch/explorer.js").read_text()
        self.assertIn("FY2027 National Defense Authorization Act (NDAA)", js)
        self.assertIn("FY2027 Intelligence Authorization Act (IAA)", js)
        self.assertIn("if(actByBill[key])return numberedBillCrumbs(key)", js)
        self.assertIn("Bill and draft unverified", js)
        self.assertNotIn("'Related references'", js)
        self.assertNotIn("link('Timeline'", js)

    def test_action_badges_replace_the_reading_plan_lane(self):
        plan = self.data["actionPlan"]
        self.assertEqual(plan["steps"], 2)
        self.assertNotIn("watch", {lane[0] for lane in self.data["lanes"]})
        records = {e["id"]: e for e in self.data["events"] + self.data["next"]}
        self.assertEqual([(a["step"], a.get("branch")) for a in plan["items"]], [(1, None), (2, 1), (2, 2)])
        for action in plan["items"]:
            self.assertTrue(records[action["anchor"]].get("timeline", True))
            self.assertIs(records[action["details"]]["timeline"], False)
            self.assertTrue(action["summary"])
            self.assertTrue(all(url.startswith("https://") for _, url in action.get("sources", [])))

    def test_president_follows_both_chambers_without_an_invented_date(self):
        edges = {(edge[0], edge[1]) for edge in self.data["edges"]}
        for chamber in ("next-house", "next-senate"):
            self.assertIn((chamber, "next-both"), edges)
        self.assertIn(("next-both", "next-president"), edges)
        self.assertNotIn(("next-house", "next-senate"), edges)
        self.assertNotIn(("next-senate", "next-house"), edges)
        for row in self.data["next"]:
            if row["id"] in {"next-both", "next-president"}:
                self.assertNotIn("forecast", row)

    def test_letter_actors_and_actions_have_public_contact_and_means(self):
        events = {row["id"]: row for row in self.data["events"]}
        letter = events["removal-letter"]
        self.assertEqual(letter["status"], "Signed a letter")
        self.assertNotIn("voted", letter["status"].lower())
        signers, recipients = [g["ids"] for g in letter["people"]]
        self.assertEqual(len(set(signers)), 12)
        self.assertEqual(len(set(recipients)), 8)
        self.assertFalse(set(signers) & set(recipients))
        for row in [*self.data["events"], *self.data["next"]]:
            self.assertTrue(row["means"])
            for group in row.get("people", []):
                for id_ in group["ids"]:
                    person = self.data["people"][id_]
                    self.assertRegex(person["party"], "^[DIR]$")
                    self.assertRegex(person["state"], "^[A-Z]{2}$")
                    self.assertRegex(person["phone"], r"^202-22[45]-[0-9]{4}$")
                    self.assertRegex(person["site"], r"^https://[^/]+\.(house|senate)\.gov(?:/|$)")
                    self.assertTrue(person["contactSource"].startswith("https://"))

    def test_clean_static_build_and_profile(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ("README.md", "AGENTS.md"):
                (root / name).write_bytes((ROOT / name).read_bytes())
            copytree(ROOT / "watch", root / "watch")
            copytree(ROOT / "docs" / "promo", root / "docs" / "promo")
            build(root)
            dist = root / "dist"
            homepage = (dist / "index.html").read_text()
            self.assertIn('href="explorer.html"', homepage)
            self.assertIn('<h1><img src="flock-congress-acb-sticker.png"', homepage)
            for name in ("bill-replay-cover.jpg", "luna-amendment-node.png", "luna-amendment-panel.png"):
                self.assertIn(f'<img src="docs/promo/{name}" alt="', homepage)
                self.assertTrue((dist / "docs" / "promo" / name).is_file())
            self.assertIn('<a href="docs/promo/bill-replay.mp4"><img', homepage)
            self.assertIn('>Watch the demo (MP4).</a>', homepage)
            self.assertEqual((dist / "docs/promo/bill-replay.mp4").read_bytes(),
                             (ROOT / "docs/promo/bill-replay.mp4").read_bytes())
            explorer = (dist / "explorer.html").read_text()
            self.assertIn('id="evidence"', explorer)
            self.assertNotIn("@@DATA@@", explorer)
            self.assertIn('<section class="process-panel" aria-labelledby="approval-title">', explorer)
            self.assertIn('<h1 id="approval-title"><img src="flock-congress-acb-sticker.png?v=', explorer)
            self.assertIn('alt="Flock Congress by Angry Citizens Brigade"', explorer)
            replay_header = explorer.split('id="bill-replay"', 1)[1].split('class="replay-controls"', 1)[0]
            self.assertRegex(replay_header, r'class="replay-head">\s*<h1 id="approval-title">')
            self.assertIn('<strong id="replay-label">Track bills and provisions</strong>',
                          replay_header)
            self.assertEqual((dist / "flock-congress-acb-sticker.png").read_bytes(),
                             (root / "watch" / "flock-congress-acb-sticker.png").read_bytes())
            self.assertIn('<dialog class="inspector evidence-dialog"', explorer)
            self.assertIn('id="replay-scrubber"', explorer)
            self.assertRegex(explorer, r'explorer\.js\?v=[a-f0-9]{12}')
            self.assertRegex(explorer, r'explorer\.css\?v=[a-f0-9]{12}')
            self.assertIn('id="replay-ticks"', explorer)
            self.assertRegex(explorer, r'<div class="flow-viewport">\s*<p id="forecast-date-note"[^>]+hidden><strong>Forecast mode:</strong>')
            self.assertNotIn('id="replay-hint"', explorer)
            self.assertNotIn('id="replay-forecast-guide"', explorer)
            self.assertNotIn('id="replay-counter"', explorer)
            self.assertNotIn('id="active-forecast-detail"', explorer)
            self.assertIn('<select id="forecast-select">', explorer)
            self.assertIn('<label for="forecast-select">Jump to:</label>', explorer)
            controls = explorer.split('id="forecast-choice"', 1)[1].split('id="replay-announcement"', 1)[0]
            self.assertLess(controls.index('id="replay-prev"'), controls.index('id="replay-next"'))
            self.assertLess(controls.index('id="forecast-select"'), controls.index('id="replay-next"'))
            self.assertIn('id="replay-again"', explorer)
            self.assertIn('id="replay-day-entity"', explorer)
            self.assertIn('id="replay-day-entity-list"', explorer)
            self.assertIn("<summary>Dated records</summary><p class=\"fine\">Sources are linked in each record.</p>", explorer)
            self.assertNotIn('id="top-crumbs"', explorer)
            self.assertNotIn('class="compact-nav"', explorer)
            self.assertIn('id="inspect-crumbs"', explorer)
            self.assertLess(explorer.index('id="inspect-stage"'), explorer.index('data-close-evidence="1"'))
            self.assertNotIn("House and Senate work runs in parallel.", explorer)
            self.assertNotIn('id="replay-summary"', explorer)
            self.assertNotIn('class="replay-key"', explorer)
            self.assertIn('id="board-fit"', explorer)
            self.assertIn('id="board-pan" aria-pressed="false" aria-controls="flow-scroll"', explorer)
            self.assertLess(explorer.index('id="board-pan"'), explorer.index('id="board-fit"'))
            self.assertLess(explorer.index('id="board-pan"'), explorer.index('id="board-minus"'))
            replay_module = explorer.split('id="bill-replay"', 1)[1].split('</section>', 1)[0]
            self.assertIn('id="replay-scrubber"', replay_module)
            self.assertIn('id="flow-scroll"', replay_module)
            strip = replay_module.split('class="board-key-strip"', 1)[1].split('class="flow-scroll"', 1)[0]
            self.assertLess(strip.index('id="board-piece-key"'), strip.index('class="board-zoom"'))
            self.assertIn('id="board-fit"', strip)
            self.assertLess(replay_module.index('id="bill-hierarchy"'), replay_module.index('id="board-piece-key"'))
            legend = replay_module.split('id="bill-hierarchy"', 1)[1].split('</details>', 1)[0]
            tree = legend.split('class="hierarchy-tree"', 1)[1].split('class="hierarchy-example"', 1)[0]
            self.assertEqual(tree.count('<li>'), 15)
            self.assertIn('class="hierarchy-tree"', legend)
            self.assertIn('<summary aria-label="How to read a bill"', legend)
            self.assertIn('class="board-hierarchy-pane"', legend)
            self.assertIn('id="bill-hierarchy-title">How to read a bill<', legend)
            self.assertLess(legend.index("<h3>Objective of Congress</h3>"), legend.index('id="bill-hierarchy-title"'))
            self.assertIn("The House and the Senate work together to create and approve the exact same bill", legend)
            self.assertIn('<svg ', legend)
            self.assertNotIn('id="board-piece-key"', legend)
            self.assertEqual(replay_module.count('id="board-piece-key"'), 1)
            self.assertLess(replay_module.index('id="board-piece-key"'), replay_module.index('id="flow-scroll"'))
            self.assertNotIn('Matching colors link each bill', legend)
            js = (dist / "explorer.js").read_text()
            self.assertIn("btn('ⓘ','event',letterInfo,'board-key-info')", js)
            self.assertIn('Multiple envelopes of different colors can link to the same letter.', js)
            for icon in ("letter", "amendment", "vote", "draft"):
                self.assertTrue((root / "dist" / f"icon-{icon}.png").is_file())
            self.assertEqual(tree.count('<ul>'), 14)
            self.assertNotIn('See all the levels:', legend)
            self.assertIn('<p>Note:</p>', legend)
            self.assertIn('<li>Not every bill uses every level.</li>', legend)
            self.assertIn('<li>Congress often uses shorthand:', legend)
            self.assertIn('Example: jump to §219(a)(1) in the official House text', legend)
            self.assertRegex(legend, r'<a href="https://www\.govinfo\.gov/[^"]+#:~:text=[^"]+" target="_blank" rel="noopener noreferrer">')
            self.assertNotIn('<a href="explorer.html" target="_blank"', (dist / "luna.html").read_text())
            self.assertIn('H.R. 8800 (House-passed text) → Division A → Title II → Subtitle B → §219 → (a) → (1)', legend)
            self.assertIn('<strong>Act</strong> = <code>FY2027 National Defense Authorization Act (NDAA)</code>', legend)
            self.assertIn('<strong>Bill</strong> = <code>H.R. #</code> (House of Representatives) or <code>S. #</code> (Senate)', legend)
            self.assertNotIn('<br>', legend)
            self.assertIn('<strong>Section</strong> = <code>§219</code>', legend)
            self.assertIn('<strong>Subsection</strong> = <code>(a)</code>', legend)
            self.assertGreater(explorer.index('id="comparables-list"'), explorer.index('id="records"'))
            self.assertNotIn('id="chart"', explorer)
            self.assertNotIn('id="forecast-cards"', explorer)
            self.assertNotIn("Follow the wording.", explorer)
            self.assertNotIn("if bundled", explorer.lower())
            profile = (dist / "luna.html").read_text()
            self.assertIn('href="tel:+12022255961"', profile)
            self.assertIn('https://luna.house.gov/contact/', profile)
