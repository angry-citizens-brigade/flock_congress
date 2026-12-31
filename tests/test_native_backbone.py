import json
from pathlib import Path
import unittest
from scripts.native_backbone import compile_native,PRESENT_NATIVE,AMEND_NATIVE,AMEND_IDS,ROLL_ALIASES,HR_PRESENT_NATIVE,HR_PRESENT,HR_SIGNED,HR_OFFICERS,FIA_RULE_NATIVE,FIA_RULE_IDS
ROOT=Path(__file__).resolve().parents[1]
class NativeBackboneTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base=json.loads((ROOT/'watch/data.json').read_text())
        cls.data=compile_native(cls.base,ROOT)
        cls.events={r['id']:r for r in cls.data['events']}
    def test_complete_source_inventory_not_complete_congress(self):
        evidence=self.data['backbone']
        self.assertEqual((evidence['recordCount'],evidence['classifiedCount'],evidence['gapCount']),(1396,1396,84))
        self.assertEqual(len({g['id'] for g in evidence['gaps']}),84)
        self.assertGreater(evidence['sourceCounts']['FIA'],0)
        self.assertGreater(evidence['sourceCounts']['Ukraine'],0)
        self.assertIn('not yet the entire ledger',evidence['coverageNote'])
    def test_badge_contract_comes_from_atlas_and_verified_actor(self):
        story=self.events["ukraine-bill-introduced"]["v2MethodStories"][0]
        self.assertEqual(story["method_id"],2)
        self.assertIn("Apr. 14 · Ukraine · H.R. 2913 · Public bill introduced: Rep. Meeks (D–NY-05) submitted",story["text"])
        self.assertIn("Ukraine · H.Res. 518",self.events["ukraine-rule-introduced"]["v2MethodStories"][0]["text"])
        self.assertIn("N/A · H.Con.Res. 126",self.events["iran-withdrawal-house-introduced"]["v2MethodStories"][0]["text"])
        self.assertNotIn("TrackAIPAC:",self.events["fia-house-introduced"]["v2MethodStories"][0]["text"])
        self.assertEqual(self.data["backbone"]["nativeVersion"],"v.2.0.0")
        self.assertEqual(self.data["backbone"]["methodBadgeCoverage"]["bound"],sum(bool(e.get("v2MethodStories")) for e in self.data["events"]))
    def test_combined_memorial_namespace_preserves_version_boundary(self):
        post=[e for e in self.events.values() if e.get("lane")=="s1353" and e.get("date","")>="2026-12-16"]
        self.assertGreater(len(post),15)
        for event in post:
            self.assertEqual(event["v2ActNamespace"],"FIA + Memorial",event["id"])
            for story in event.get("v2MethodStories",[]):
                self.assertEqual(story["text"].split(" · ")[1],"FIA + Memorial",event["id"])
        for event in self.events.values():
            if event not in post:
                self.assertNotIn("v2ActNamespace",event,event["id"])
                if event.get("lane")=="s1353":
                    for story in event.get("v2MethodStories",[]):
                        self.assertEqual(story["text"].split(" · ")[1],"Memorial",event["id"])
        self.assertEqual(self.data["billColors"]["s1353"]["act"],"Memorial")
        self.assertEqual(self.data["billColors"]["fia"]["act"],"FIA")

    def test_reviewed_action_badges_keep_exact_scope_and_outcomes(self):
        from scripts.native_backbone import REVIEWED_ACTION_BADGES
        self.assertEqual(len(REVIEWED_ACTION_BADGES), 35)
        self.assertEqual(self.data["backbone"]["methodBadgeCoverage"], {"bound":107,"nativeRecords":165})
        original={x["id"]:x for x in self.base["events"]}
        for native,eid,measure,mid,proof,body,*extra in REVIEWED_ACTION_BADGES:
            event=self.events[native]
            story=event["v2MethodStories"][0]
            self.assertEqual((story["event_id"], story["method_id"], story["source"]),(eid,mid,proof))
            self.assertIn(body,story["text"])
            self.assertEqual(event["backboneEvidence"][0]["custody"]["effect"],"none")
            self.assertIn(measure,event["backboneEvidence"][0]["targets"])
            self.assertTrue(any(u==proof for _,u in event["sources"]))
            self.assertEqual(event["processLink"],original[native]["processLink"])
            self.assertEqual(event.get("custodyRoute"), original[native].get("custodyRoute"))
            self.assertEqual(event["title"],original[native]["title"])
            self.assertEqual(event.get("recordedVote"),original[native].get("recordedVote"))
            if extra and extra[0]: self.assertIn(" · "+extra[0]+" · ",story["text"])
        filed=self.events["fia-s1353-senate-paul-filed-dec18"]["v2MethodStories"][0]
        tabled=self.events["fia-s1353-senate-paul-lie-on-table-dec18"]["v2MethodStories"][0]
        self.assertEqual((filed["method_id"],tabled["method_id"]),(308,309))
        self.assertIn("no vote",tabled["text"])
        self.assertNotIn("v2MethodStories",self.events["fia-s1353-senate-paul-text-dec18"])
        self.assertNotIn("v2MethodStories",self.events["memorial-s1353-reported"])
        self.assertIn("17 signers",self.events["organ-senate-stopgap-cloture-filed"]["v2MethodStories"][0]["text"])
        self.assertIn("taking up the bill",self.events["senate-ndaa-cloture-filed"]["v2MethodStories"][0]["text"])
    def test_reviewed_observations_preserve_source_and_suppress_unverified_routes(self):
        from scripts.native_backbone import REVIEWED_OBSERVATION_BADGES
        self.assertEqual(len(REVIEWED_OBSERVATION_BADGES),7)
        for native,ids,bill,node,loc,explanation,mid,body,proof in REVIEWED_OBSERVATION_BADGES:
            e=self.events[native]
            self.assertEqual([b["event_id"] for b in e["backboneEvidence"]],ids)
            self.assertEqual(e["backboneObservation"],{"billKey":bill,"node":node,"routeVerified":False,"observedLocation":loc})
            self.assertNotIn("custodyRoute",e)
            self.assertNotIn("edges",e["processLink"])
            self.assertNotIn("handoff",e["processLink"])
            self.assertIn(body,e["v2MethodStories"][0]["text"])
            self.assertEqual(e["v2MethodStories"][0]["source"],proof)
            for frame in self.data["replay"]:
                if native in frame.get("records",[]):self.assertNotIn("via",frame.get("chipStatus",{}).get(bill,{}))
    def test_editorial_group_and_static_endpoint(self):
        group=self.events[AMEND_NATIVE]
        self.assertEqual([r['event_id'] for r in group['backboneEvidence']],AMEND_IDS)
        self.assertEqual(group['custodyKind'],'procedure')
        self.assertNotIn('custodyRoute',group)
        record=self.events[PRESENT_NATIVE]
        self.assertEqual(record['date'],'2026-12-21')
        self.assertFalse(record['backboneObservation']['routeVerified'])
        self.assertNotIn('custodyRoute',record)
        self.assertTrue(self.events['fia-s1353-enrolled-dec22']['backbonePublicationOnly'])
        self.assertEqual(self.events['fia-s1353-enrolled-dec22']['backboneEvidence'][0]['method_id'],1000)
        self.assertEqual(self.events['fia-s1353-enrolled-dec22']['backboneEvidence'][0]['custody']['effect'],'none')
    def test_s1353_signing_is_verified_without_invented_route_or_ledger_binding(self):
        signed=self.events['fia-s1353-signed-dec30']
        self.assertEqual(signed['date'],'2026-12-30')
        self.assertEqual(signed['backboneObservation'],{'billKey':'s1353','node':'law','routeVerified':False,'enactment':True})
        self.assertEqual(signed['boardMarker']['icon'],'law')
        self.assertNotIn('custodyRoute',signed)
        self.assertNotIn('backboneEvidence',signed)
        self.assertTrue(any('whitehouse.gov' in u for _,u in signed['sources']))
        self.assertTrue(any('BILLS-119s1353enr' in u for _,u in signed['sources']))
        self.assertIn('Compliance has not been verified.',signed['means'])
        self.assertEqual(self.data['custodyWatchFocus']['fia-s1353-enrolled-dec22']['until'],signed['id'])
    def test_hr1520_presentment_and_enactment_are_observations(self):
        p=self.events[HR_PRESENT_NATIVE]
        s=self.events['organ-stopgap-signed']
        self.assertEqual([x['event_id'] for x in p['backboneEvidence']],[HR_PRESENT,*HR_OFFICERS])
        self.assertEqual(p['backboneObservation'],{'billKey':'organ','node':'pr','routeVerified':False})
        self.assertEqual(s['backboneEvidence'][0]['event_id'],HR_SIGNED)
        self.assertEqual(s['backboneObservation'],{'billKey':'organ','node':'law','routeVerified':False,'enactment':True})
        self.assertNotIn('connector',s['boardMarker'])
        self.assertEqual(p['date'],'2026-12-11')
        self.assertEqual(s['date'],'2026-12-12')
    def test_verified_routes_replace_legacy_hints(self):
        for lid,kind,before,after in (
            ("organ-house-referral","organ","hd","hc"),
            ("memorial-s1353-senate-referred","s1353","sd","sc"),
        ):
            route=self.events[lid]["custodyRoute"]
            self.assertEqual((route["billKey"],route["from"],route["to"]),(kind,before,after))
            self.assertEqual(self.events[lid]["backboneEvidence"][0]["custody"]["effect"],"verified")
    def test_fia_ukraine_source_groups(self):
        self.assertEqual(len(self.events['ukraine-introduced']['backboneEvidence']),9)
        self.assertEqual(len(self.events['fia-house-referred']['backboneEvidence']),2)
        for lid,tally in [('ukraine-discharge-vote',(218,204)),('ukraine-rule-vote',(216,204)),('ukraine-house-passed',(226,195)),('senate-2913-cloture-failed',(45,50))]:
            r=self.events[lid]['backboneRoll']
            self.assertEqual((r['yea'],r['nay']),tally)
    def test_message_and_desk_observations_do_not_invent_route(self):
        msg=self.events["memorial-s1353-house-received"]
        self.assertTrue(msg["backboneMessageOnly"])
        self.assertEqual(msg["date"],"2026-11-16")
        self.assertEqual([r["method_id"] for r in msg["backboneEvidence"]],[411,412])
        desk=self.events["v2-s1353-house-desk-nov17"]
        self.assertEqual(desk["date"],"2026-11-17")
        self.assertEqual(desk["backboneObservation"]["observedLocation"],"house_desk")
        for lid,node in (("organ-senate-referral","sc"),("organ-house-funding-received-senate","sf"),("fia-s1353-senate-received-dec17","sf"),("v2-s1353-house-desk-nov17","hf")):
            event=self.events[lid]
            self.assertEqual(event["backboneObservation"]["node"],node)
            self.assertFalse(event["backboneObservation"]["routeVerified"])
            self.assertNotIn("custodyRoute",event)
            self.assertFalse(event.get("processLink",{}).get("handoff"))
    def test_ukraine_and_fia_observations_preserve_source_bound_endpoints(self):
        for lid,node,methods in (("ukraine-senate-received","sf",[251]),("ukraine-senate-calendar","sf",[254,264]),("fia-house-referred","hc",[11,12])):
            event=self.events[lid]
            self.assertEqual(event["backboneObservation"]["node"],node)
            self.assertFalse(event["backboneObservation"]["routeVerified"])
            self.assertEqual([r["method_id"] for r in event["backboneEvidence"]],methods)
            self.assertNotIn("custodyRoute",event)
            self.assertFalse(event.get("processLink",{}).get("handoff"))
            self.assertFalse(event.get("processLink",{}).get("edges"))
        self.assertEqual(self.events["fia-house-introduced"]["backboneEvidence"][0]["method_id"],2)
        self.assertEqual(self.events["ukraine-senate-first-reading"]["backboneEvidence"][0]["method_id"],253)
    def test_iran_resolution_source_inventory_without_duplicate_vote_or_handoff(self):
        self.assertEqual(self.data['backbone']['sourceCounts']['Iran withdrawal'],14)
        for lid,node,ids in (("iran-withdrawal-house-referred","hc",[11]),("iran-withdrawal-house-taken-up","hf",[85,94,59,94]),("iran-withdrawal-senate-referred","sc",[251,257])):
            event=self.events[lid]
            self.assertFalse(event["backboneObservation"]["routeVerified"])
            self.assertEqual(event["backboneObservation"]["node"],node)
            self.assertEqual([r["method_id"] for r in event["backboneEvidence"]],ids)
        vote=self.events["iran-withdrawal-house-passed"]
        self.assertEqual([r["method_id"] for r in vote["backboneEvidence"]],[130,55,136,139,134])
        self.assertEqual(vote["backboneRoll"]["verifiedPositionCount"],432)
        self.assertEqual((vote["backboneRoll"]["yea"],vote["backboneRoll"]["nay"],vote["backboneRoll"]["not_voting"]),(213,208,11))
        self.assertIn("superseded",vote["means"])
        self.assertNotIn("edges",self.events["iran-withdrawal-house-debate-consent"]["processLink"])
    def test_ukraine_floor_detail_without_extra_final_votes(self):
        senate=self.events["senate-2913-cloture-failed"]
        self.assertEqual([r["method_id"] for r in senate["backboneEvidence"]],[347,345,294,369])
        self.assertEqual(senate["backboneRoll"]["nay"],50)
        self.assertIn("changed his vote to no",senate["means"])
        self.assertTrue(any("PgS6090.htm" in u for _,u in senate["sources"]))
        house=self.events["ukraine-discharge-vote"]
        self.assertEqual([r["method_id"] for r in house["backboneEvidence"]],[69,997,998,999,136,139])
        self.assertEqual(house["backboneRoll"]["yea"],218)
        ledger=json.loads((ROOT/'backbone-review/ledger.json').read_text())
        audit=ledger['audit']['dec24_method1000']
        self.assertEqual(audit['alias_to_canonical'],{'119-hres518-discharge-moved':'119-hres518-discharge-called'})
        called=next(r for r in ledger['records'] if r['event_id']=='119-hres518-discharge-called')
        self.assertEqual(len(called['source_action_clocks']),2)
        self.assertFalse(any(r['event_id']=='119-hres518-discharge-moved' for r in ledger['records']))
        self.assertIn("superseded that preliminary opinion",house["means"])
        self.assertIn("17 signers",self.events["senate-procedure"]["means"])
        self.assertTrue(any("PgS5932-2" in u for _,u in self.events["senate-procedure"]["sources"]))
    def test_deemed_previous_question_is_not_another_vote(self):
        event=self.events["ukraine-house-passed"]
        self.assertEqual(event["backboneRoll"]["id"],"119:house:2:207")
        pq=event["backboneEvidence"][1]
        self.assertEqual((pq["event_id"],pq["method_id"]),("119-hr2913-previous-question",55))
        self.assertEqual(pq["custody"]["effect"],"none")
        self.assertIn("without a separate vote",event["means"])
        self.assertTrue(any("PgH3879" in u for _,u in event["sources"]))
        self.assertFalse(any(e["id"]=="119-hr2913-previous-question" for e in self.data["events"]))
    def test_senate300_dated_roster_provenance(self):
        e=self.events["senate-2913-cloture-failed"]
        self.assertEqual(e["backboneRoll"]["verifiedPositionCount"],100)
        self.assertIn("100 positions",e["recordedVote"]["sourceLabel"])
        self.assertTrue(any("PgS6089-2" in u for _,u in e["sources"]))
        ledger=json.loads((ROOT/"backbone-review/ledger.json").read_text())
        r=next(x for x in ledger["records"] if x["event_id"]=="119-hr2913-senate-roll300")
        by_label={a["label"]:a["actor_id"] for a in r["actor_refs"]}
        self.assertEqual(len(by_label),100)
        self.assertEqual(by_label["Husted (R-OH)"],"member:H001104")
        self.assertEqual(by_label["Graham (R-SC)"],"member:G000608")
        self.assertNotIn("Brown (D-OH)",by_label)
        self.assertEqual(r["vote_identity_review"]["later_identity_crosswalk_date"],"2026-12-11")
        self.assertTrue(all(x["source_native_lis_id"] is None for x in r["vote_identity_review"]["identity_positions"].values()))
    def test_rule1700_second_meeting_without_fictional_house_vote(self):
        event=self.events[FIA_RULE_NATIVE]
        self.assertEqual([x['event_id'] for x in event['backboneEvidence']],FIA_RULE_IDS)
        self.assertEqual(event['date'],'2026-12-14')
        self.assertIn('5–6',event['fact']); self.assertIn('7–4',event['fact'])
        self.assertIn('not House adoption',event['means'])
        self.assertNotIn('custodyRoute',event)
        self.assertNotIn('recordedVote',event)
        self.assertEqual(self.events['fia-warrant-rule-vote']['date'],'2026-12-09')
        self.assertIn('6–6',self.events['fia-warrant-rule-vote']['title'])
        self.assertEqual(len(event['sources']),2)
    def test_ndaa_source_rows_and_rosters_are_bound_without_duplicate_stops(self):
        ledger=json.loads((ROOT/'backbone-review/ledger.json').read_text())
        audit=ledger['audit']['dec24_hr11244_rule1691_1699']
        self.assertEqual(len(audit['source_action_crosswalk']),39)
        self.assertEqual(len(audit['prior_shared_records']),2)
        self.assertEqual(sum(audit['roll_roster_counts'].values()),2160)
        self.assertEqual(len(audit['committee_record_tables_raw']),7)
        for lid,roll,yes,no,nv in [('ndaa-11244-rule-rejected',351,197,224,11),('ndaa-1699-previous-question',358,213,210,9),('ndaa-1699-rule-rejected',359,212,216,4),('ndaa-11244-suspension-failed-dec16',366,205,216,11)]:
            e=self.events[lid]
            r=e['backboneRoll']
            self.assertEqual((r['id'],r['yea'],r['nay'],r['not_voting'],r['verifiedPositionCount']),(f'119:house:2:{roll}',yes,no,nv,432))
            self.assertNotIn('custodyRoute',e)
            self.assertIn('H.Res.' if roll!=366 else 'H.R. 11244',e['v2MethodStories'][0]['text'])
        rolls=self.events['ndaa-11244-rule-rejected']['backboneRelatedRolls']
        self.assertEqual([r['id'] for r in rolls],['119:house:2:351','119:house:2:350'])
        self.assertFalse(self.events['ndaa-11244-house-referral']['backboneObservation']['routeVerified'])
        self.assertIn('Book II',self.events['ndaa-11244-suspension-motion-dec16']['means'])
        self.assertIn('Omar',self.events['ndaa-11244-suspension-failed-dec16']['means'])
    def test_hr8800_exact_rosters_and_separate_method_holds(self):
        d=json.loads((ROOT/'backbone-review/ledger.json').read_text())
        a=d['audit']['dec25_hr8800_review']
        self.assertEqual(len(a['source_action_crosswalk']),108);self.assertEqual(len(a['committee_record_tables_raw']),13)
        self.assertEqual(sum(bool(x) for x in a['source_action_crosswalk'].values()),104)
        self.assertEqual(len(self.data['backbone']['pendingSourceRows']),4)
        rolls=[r for r in d['records'] if r['event_id'].startswith('119-hr8800-') and 'roll' in r]
        self.assertEqual(len(rolls),25);self.assertEqual(sum(len(r['actor_refs']) for r in rolls),10875)
        for n in (260,265):
            rr=next(r['roll'] for r in rolls if r['roll']['id'].endswith(':'+str(n)))
            self.assertEqual(len(rr['delegate_rows']),6);self.assertFalse(rr['delegate_votes_decisive'])
        e=self.events['house-passed'];self.assertEqual(e['backboneRoll']['verifiedPositionCount'],431)
        self.assertEqual((e['backboneRoll']['yea'],e['backboneRoll']['nay']),(216,212))
        self.assertEqual(e['backboneRelatedRolls'][0]['id'],'119:house:2:277')
        self.assertFalse(self.events['senate-received-house']['backboneObservation']['routeVerified'])
        self.assertEqual(self.events['house-ndaa-rule-first']['backboneEvidence'][0]['method_id'],33)
        self.assertEqual(self.events['house-ndaa-rule-rejected']['backboneRoll']['id'],'119:house:2:231')
        self.assertEqual(self.events['house-ndaa-rule-adopted']['backboneRoll']['id'],'119:house:2:254')
        self.assertFalse(self.events['house-draft']['backboneObservation']['routeVerified'])
        for lid in ('luna-floor-319','luna-floor-320'):
            self.assertIn('No separate named vote',self.events[lid]['means'])
            self.assertNotIn('v2MethodStories',self.events[lid])
    def test_no_duplicate_roll_or_mutation(self):
        self.assertEqual(len(self.data['events']),len(self.base['events'])+4)
        self.assertEqual(len(self.data['replay']),len(self.base['replay'])+4)
        self.assertEqual(len(set(r['id'] for r in self.data['events'])),len(self.data['events']))
        self.assertEqual(sum(PRESENT_NATIVE in frame['records'] for frame in self.data['replay']),1)
        for alias,eid in ROLL_ALIASES.items():
            self.assertEqual(self.events[alias]['backboneEvidence'][0]['event_id'],eid)
            self.assertEqual(self.events[alias]["backboneRoll"]["id"],self.events[alias]["backboneEvidence"][0]["roll_id"])
        self.assertNotIn('backbone',self.base)
