"""Compile validated v2 evidence into the existing Flock board, not a second UI.

Editorial selection is explicit; unselected evidence remains in the pinned source
ledger. Only source-proven positions enter the board, and an incomplete handoff
must never animate. Historical v1 records without a verified identity crosswalk
remain visible with their original evidence during migration.
"""
from collections import Counter
import csv
from datetime import date
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import re
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from project_backbone_disclosure_preview import project_disclosures

ARCHIVE = "https://github.com/angry-citizens-brigade/git_congress"
PRESENT = "119-s1353:presented-dec21"
PRESENT_NATIVE = "fia-s1353-presented-dec21"
HR_PRESENT_NATIVE = "v2-hr1520-presented-dec11"
HR_PRESENT = "119-hr1520-present"
HR_SIGNED = "119-hr1520-signed"
HR_OFFICERS = ["119-hr1520-speaker-sign","119-hr1520-senate-officer-sign"]
FIA_RULE_NATIVE = "v2-fia-rule1700-dec14"
FIA_RULE_IDS = ["119-hr11245-rule1700-vote437","119-hr11245-rule1700-reported"]
AMEND_NATIVE = "v2-s1353-additional-amendments-dec18"
AMEND_IDS = [f"119-s1353:{action}-{n}" for n in (7134,7135,7136,7138,7139) for action in ("file","order-lie")]
ROLL_ALIASES = {
    "organ-house-stopgap-approved": "119-house-2-roll343",
    "organ-senate-stopgap-cloture-passed": "119-hr1520-roll303",
    "organ-senate-stopgap-budget-waiver": "119-hr1520-roll304",
    "organ-senate-stopgap-concurred": "119-hr1520-roll305",
    "senate-ndaa-cloture-failed": "119-senate-2-roll195",
    "fia-s1353-senate-concurred-dec20": "119-s1353:vote339",
    "fia-s1353-house-passed-dec16": "119-s1353:house-roll365",
    "senate-ndaa-cloture-failed-dec20": "119-senate-2-roll340",
    "iran-withdrawal-house-passed":"119-hconres126-house-roll354",
    "ukraine-discharge-vote":"119-hres518-house-roll200",
    "ukraine-rule-vote":"119-hres518-house-roll206",
    "ukraine-house-passed":"119-hr2913-house-roll207",
    "senate-2913-cloture-failed":"119-hr2913-senate-roll300",
    "house-passed":"119-hr8800-passage-roll278",
    "house-ndaa-rule-rejected":"119-hr8800-rule1398-decision-roll",
    "house-ndaa-rule-adopted":"119-hr8800-rule1438-decision-roll",
}

# Source-bound concise action sentences. Existing document-only comparison
# records are not procedural actions; exact amendment IDs remain distinct.
REVIEWED_ACTION_BADGES = [
    ["fia-s1353-house-motion-dec16", "119-s1353:house-suspend-motion", "119:s:1353", 61, "https://www.govinfo.gov/content/pkg/CREC-2026-12-16/html/CREC-2026-12-16-pt1-PgH7500.htm", "Rep. Lee (R–FL) moved to fast-track the memorial and surveillance text.", None, "Memorial + FIA"],
    ["senate-6574", "119-samdt6574:submit", "119:s:4784", 308, "https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4784.xml", "Sen. Cotton (R–AR) submitted proposed §618 intelligence-sharing language.", "S.Amdt. 6574"],
    ["senate-6691", "119-samdt6691:submit", "119:s:4784", 308, "https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4784.xml", "Sen. Wicker (R–MS) submitted proposed §618 intelligence-sharing language.", "S.Amdt. 6691"],
    ["organ-iran-cutoff-consent-blocked", "119-hr1520-duckworth-consent-blocked", "119:hr:1520", 293, "https://www.govinfo.gov/content/pkg/CREC-2026-12-11/html/CREC-2026-12-11-pt1-PgS6350-4.htm", "Sen. Barrasso (R–WY) objected to Sen. Duckworth’s Iran funding cutoff request; no vote."],
    ["organ-correction-senate-agreed", "119-hconres128-enrollment-correction-adopted", "119:hconres:128", 466, "https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hconres/BILLSTATUS-119hconres128.xml", "The Senate agreed without objection to change H.R. 1520’s title.", None, "Organ"],
    ["fia-s1353-house-notice-dec21", "119-s1353:house-concurrence-notice-received", "119:s:1353", 412, "https://www.govinfo.gov/content/pkg/CREC-2026-12-21/pdf/CREC-2026-12-21.pdf#page=4", "The House received notice that the Senate had agreed to its amendment.", None, "Memorial + FIA"],
    ["organ-house-markup","119-hr1520-order-report","119:hr:1520",33,"https://docs.house.gov/meetings/IF/IF00/20250429/118178/CRPT-119-IF00-Vote016-20250429.pdf","House Energy and Commerce Committee voted 46–1 to report the bill favorably."],
    ["organ-house-report","119-hr1520-report","119:hr:1520",35,"https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr1520.xml","House Energy and Commerce Committee filed H.Rept. 119-159."],
    ["organ-house-passed","119-hr1520-house-pass","119:hr:1520",63,"https://www.govinfo.gov/content/pkg/CREC-2025-06-23/html/CREC-2025-06-23-pt1-PgH2858.htm","The House passed the transplant bill by voice vote under suspension."],
    ["organ-senate-amendment","119-hr1520-substitute-adopted","119:hr:1520",324,"https://www.govinfo.gov/content/pkg/CREC-2026-11-19/html/CREC-2026-11-19-pt1-PgS5788.htm","The Senate adopted the substitute from Sen. Moody (R–FL) by unanimous consent.","S.Amdt. 7028"],
    ["organ-senate-passed","119-hr1520-senate-pass","119:hr:1520",367,"https://www.govinfo.gov/content/pkg/CREC-2026-11-19/html/CREC-2026-11-19-pt1-PgS5788.htm","The Senate passed the amended transplant bill by unanimous consent."],
    ["organ-senate-stopgap-cloture-filed","119-hr1520-file-cloture","119:hr:1520",344,"https://www.govinfo.gov/content/pkg/CREC-2026-12-09/html/CREC-2026-12-09-pt1-PgS6092.htm","Sen. Thune (R–SD) filed to end debate on accepting the House funding text; 17 signers."],
    ["intel-bill-committee-vote","119-s4615-order-report","119:s:4615",282,"https://www.govinfo.gov/content/pkg/CRPT-119srpt133/html/CRPT-119srpt133.htm","Senate Intelligence Committee voted 14–3 to report its original bill."],
    ["senate-ndaa-cloture-filed","119-s4784-cloture-jun24","119:s:4784",344,"https://www.govinfo.gov/content/pkg/CREC-2026-06-24/html/CREC-2026-06-24-pt1-PgS3192-5.htm","Sen. Thune (R–SD) filed to end debate on taking up the bill; 17 signers."],
    ["senate-ndaa-reconsider-entered-jul14","119-s4784-reconsider-roll195","119:s:4784",369,"https://www.govinfo.gov/content/pkg/CREC-2026-07-14/html/CREC-2026-07-14-pt1-PgS3918-6.htm","Sen. Thune (R–SD) entered reconsideration of the failed cloture vote."],
    ["senate-ndaa-proceed-jul14","119-s4784-motion-to-proceed-jul14","119:s:4784",290,"https://www.govinfo.gov/content/pkg/CREC-2026-07-14/html/CREC-2026-07-14-pt1-PgS3919.htm","Sen. Thune (R–SD) moved to take up the defense bill."],
    ["senate-ndaa-proceed-jul20","119-s4784-motion-to-proceed-jul20","119:s:4784",290,"https://www.govinfo.gov/content/pkg/CREC-2026-07-20/html/CREC-2026-07-20-pt1-PgS4145-8.htm","Sen. Thune (R–SD) moved to take up the defense bill."],
    ["senate-ndaa-proceed-jul23","119-s4784-motion-to-proceed-jul23","119:s:4784",290,"https://www.govinfo.gov/content/pkg/CREC-2026-07-23/html/CREC-2026-07-23-pt1-PgS4241-8.htm","Sen. Thune (R–SD) moved to take up the defense bill."],
    ["senate-ndaa-proceed-jul27","119-s4784-motion-to-proceed-jul27","119:s:4784",290,"https://www.govinfo.gov/content/pkg/CREC-2026-07-27/html/CREC-2026-07-27-pt1-PgS4276.htm","Sen. Thune (R–SD) moved to take up the defense bill."],
    ["senate-ndaa-proceed-withdrawn-jul23","119-s4784-withdraw-motion-jul23","119:s:4784",382,"https://www.govinfo.gov/content/pkg/CREC-2026-07-23/pdf/CREC-2026-07-23-pt1-PgS4251.pdf#page=3","Sen. Thune (R–SD) withdrew his motion to take up the bill."],
    ["senate-ndaa-reconsider-agreed-dec20","119-s4784-dec20-reconsideration-agreed","119:s:4784",370,"https://www.govinfo.gov/content/pkg/CREC-2026-12-19/pdf/CREC-2026-12-19.pdf#page=50","The Senate agreed to reconsider the earlier cloture vote; cloture was not yet invoked."],
    ["memorial-s1353-hearing","119-s1353:national-parks-hearing","119:s:1353",275,"https://www.energy.senate.gov/hearings/hearings-national-park-subcommittee-to-receive-testimony-on-pending-legislation/","The Senate National Parks Subcommittee heard testimony on the memorial bill."],
    ["memorial-s1353-ordered-reported","119-s1353:ordered-reported","119:s:1353",282,"https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s1353.xml","Senate Energy and Natural Resources Committee ordered the bill reported with an amendment."],
    ["memorial-s1353-committee-amendment","119-s1353:committee-amendment-adopted","119:s:1353",324,"https://www.govinfo.gov/content/pkg/CREC-2026-11-12/html/CREC-2026-11-12-pt1-PgS5666-8.htm","The Senate adopted the memorial committee amendment by unanimous consent en bloc."],
    ["memorial-s1353-senate-passed","119-s1353:senate-passage","119:s:1353",367,"https://www.govinfo.gov/content/pkg/CREC-2026-11-12/html/CREC-2026-11-12-pt1-PgS5666-8.htm","The Senate passed the amended memorial bill by unanimous consent en bloc."],
    ["fia-s1353-house-debate-dec16","119-s1353:house-debate","119:s:1353",62,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/html/CREC-2026-12-16-pt1-PgH7500.htm","The House debated the fast-track motion for 40 minutes.",None,"Memorial + FIA"],
    ["fia-s1353-senate-concurrence-motion-dec17","119-s1353:motion-plain-concur","119:s:1353",984,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) moved to accept the House surveillance amendment.",None,"Memorial + FIA"],
    ["fia-s1353-senate-cloture-filed-dec17","119-s1353:cloture-filed","119:s:1353",344,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) filed to end debate on accepting the House amendment.",None,"Memorial + FIA"],
    ["fia-s1353-senate-amendment-7120-dec17","119-s1353:motion-concur-further-7120","119:s:1353",984,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) moved to concur with a further amendment.","S.Amdt. 7120","Memorial + FIA"],
    ["fia-s1353-senate-amendment-7121-dec17","119-s1353:offer-7121","119:s:1353",316,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) proposed changing S.Amdt. 7120.","S.Amdt. 7121","Memorial + FIA"],
    ["fia-s1353-senate-referral-motion-7122-dec17","119-s1353:referral-motion-7122","119:s:1353",331,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) moved to send the House amendment to committee with instructions.","S.Amdt. 7122","Memorial + FIA"],
    ["fia-s1353-senate-amendment-7123-dec17","119-s1353:offer-7123","119:s:1353",316,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) proposed changing the referral instructions.","S.Amdt. 7123","Memorial + FIA"],
    ["fia-s1353-senate-amendment-7124-dec17","119-s1353:offer-7124","119:s:1353",310,"https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67","Sen. Thune (R–SD) proposed changing S.Amdt. 7123.","S.Amdt. 7124","Memorial + FIA"],
    ["fia-s1353-senate-paul-filed-dec18","119-s1353:file-7137","119:s:1353",308,"https://www.govinfo.gov/content/pkg/CREC-2026-12-18/pdf/CREC-2026-12-18.pdf#page=49","Sen. Paul (R–KY) submitted the warrant amendment in writing.","S.Amdt. 7137","Memorial + FIA"],
    ["fia-s1353-senate-paul-lie-on-table-dec18","119-s1353:order-lie-7137","119:s:1353",309,"https://www.govinfo.gov/content/pkg/CREC-2026-12-18/pdf/CREC-2026-12-18.pdf#page=49","The Senate ordered the written amendment to lie on the table; no vote.","S.Amdt. 7137","Memorial + FIA"],
]

def source_rows(record):
    return [[x["locator"],x["url"]] for x in record["evidence"]]
def binding(record):
    return {k: deepcopy(record[k]) for k in ("event_id","method_id","targets","time_precision","custody","evidence") if k in record}
# Existing canonical observations; no inferred continuous custody.
REVIEWED_OBSERVATION_BADGES = [
    ["intel-bill", ["119-s4615-original-measure-reported", "119-s4615-calendar-420"], "intel", "sf", "senate_calendar", "The original committee bill was reported and placed on Calendar No. 420; no earlier referral of the numbered bill or continuous transfer route is established.", 988, "Sen. Cotton (R–AR) reported the original intelligence bill; calendar 420.", "https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4615.xml"],
    ["senate-bill", ["119-s4784-original-measure-reported", "119-s4784-written-report", "119-s4784-read-twice", "119-s4784-calendar-436"], "senate", "sf", "senate_calendar", "The Senate original bill was reported with S.Rept. 119-127, read twice and placed on Calendar No. 436. Exact intermediate custody and delivery route are unverified.", 988, "Sen. Wicker (R–MS) reported the original defense bill; calendar 436.", "https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s4784.xml"],
    ["organ-introduced", ["119-hr1520-introduce"], "organ", "hd", "house_introduction", "The introduced edition confirms the sponsor and date, not the exact submission route or intermediate custody.", 2, "Rep. Cammack (R–FL-03) introduced the organ-transplant bill.", "https://www.govinfo.gov/content/pkg/BILLS-119hr1520ih/html/BILLS-119hr1520ih.htm"],
    ["organ-house-take-up", ["119-hr1520-house-take-up", "119-hr1520-suspension-motion"], "organ", "hf", "house_floor", "The House considered the motion to suspend the rules and pass the transplant bill. No separate debate-rule vote or continuous edition route is verified.", 85, "The House took up the transplant bill under suspension of the rules.", "https://www.govinfo.gov/content/pkg/CREC-2025-06-23/html/CREC-2025-06-23-pt1-PgH2858.htm"],
    ["organ-senate-take-up", ["119-hr1520-senate-take-up", "119-hr1520-help-discharge"], "organ", "sf", "senate_floor", "One unanimous-consent order discharged HELP and opened immediate Senate consideration. No continuous edition-transfer route or separate committee approval is established.", 710, "The Senate discharged HELP and took up the bill without objection.", "https://www.govinfo.gov/content/pkg/CREC-2026-11-19/html/CREC-2026-11-19-pt1-PgS5788.htm"],
    ["memorial-s1353-introduced", ["119-s1353:introduced"], "s1353", "sd", "senate_introduction", "The introduced edition records the sponsor and date. The original bill addressed the memorial only; the delivery route is not established.", 246, "Sen. Murkowski (R–AK) introduced the Second Division Memorial bill.", "https://www.govinfo.gov/content/pkg/BILLS-119s1353is/html/BILLS-119s1353is.htm"],
    ["fia-s1353-senate-taken-up-dec17", ["119-s1353:lay-message", "119-s1353:lay-message-request"], "s1353", "sf", "senate_floor", "The presiding officer laid the House message before the Senate without objection. This establishes floor consideration, not agreement with the amendment or continuous delivery.", 413, "The Senate placed the House amendment before the chamber without objection.", "https://www.govinfo.gov/content/pkg/CREC-2026-12-16/pdf/CREC-2026-12-16-senate.pdf#page=67"],
]

def method_story(record, event, atlas, target_map, people, lane_act=None):
    """Use the approved display cell; add only dated, proven actor metadata."""
    mid=record["method_id"]
    if mid is None or mid not in atlas:return None
    heading,sep,body=atlas[mid][5].partition(": ")
    if not sep:return None
    # The identity must come from the action record, not a roster of voters,
    # a committee's chair or a modern roster. A generic role is valid fallback.
    refs=[a for a in record.get("actor_refs",[]) if a.get("role") in ("sponsor","motion_mover","requester","speaker") and a.get("actor_id","").startswith("member:") and a.get("evidence")]
    if mid in (2,3,4,5,6):refs=[a for a in refs if a["role"]=="sponsor"]
    else:refs=[a for a in refs if a["role"]!="sponsor"]
    actor_name=None
    if len(refs)==1:
        ref=refs[0]; label=ref["label"]
        person=people.get(ref["actor_id"].split(":")[1],{})
        match=re.search(r"[\[(]([RDI])[-–]([A-Z]{2})(?:[-–](\d{1,2}))?[\])]",label)
        source_family=re.match(r"(?:Rep\. |Sen\. )?([^,]+),",label)
        family=source_family.group(1) if source_family else person.get("familyName")
        event_meta=re.search(r"[\[(]([RDI])[-–]([A-Z]{2})(?:[-–](\d{1,2}))?[\])]",event.get("actor",""))
        # An existing event's explicit metadata can supply the district only
        # when the dated official actor and party/state already match.
        if match and not match.group(3) and event_meta and family and family in event.get("actor","") and match.groups()[:2]==event_meta.groups()[:2]:
            match=event_meta
        house=atlas[mid][1].startswith("House")
        if family and match and (not house or match.group(3)):
            party,state,district=match.groups(); meta=party+"–"+state+("-"+district.zfill(2) if house and district else "")
            actor_name=("Rep. " if house else "Sen. ")+family+" ("+meta+")"
            subject=re.match(r"^(A House member|A member|A senator|A petition signer|An eligible member|A representative)\b",body)
            if subject:body=actor_name+body[subject.end():]
            else:actor_name=None
    labels={"hr":"H.R.","s":"S.","hres":"H.Res.","sres":"S.Res.","hconres":"H.Con.Res.","sconres":"S.Con.Res.","hjres":"H.J.Res.","sjres":"S.J.Res.","hamdt":"H.Amdt.","samdt":"S.Amdt."}
    targets=record.get("targets",[])
    codes=[]
    for t in targets:
        fields=t.split(":")
        if len(fields)>=3 and fields[1] in labels:codes.append(labels[fields[1]]+" "+fields[2])
    if not codes:return None
    acts=list(dict.fromkeys(([lane_act] if lane_act else [])+[target_map[t] for t in targets if t in target_map and target_map[t]!="Iran withdrawal"]))
    stamp=date.fromisoformat(record["date"]).strftime("%b. %d").replace(" 0"," ") if record.get("date") else "Date unknown"
    # Motion subject comes from the first explicit target; additional measures
    # are collected in the inspector, not guessed from a nearby train.
    code=codes[0]
    text=" · ".join((stamp," + ".join(acts) or "N/A",code,heading+": "+body))
    if record.get("roll"):
        roll=record["roll"]
        text+=f" · {roll['yea']} yes, {roll['nay']} no"
        if roll.get("disposition"):text+=" · "+roll["disposition"]
    return {"event_id":record["event_id"],"method_id":mid,"text":text,"heading":heading,"actor":actor_name,"source":record["evidence"][0]["url"],"summary":record.get("summary",record.get("label",""))}

def compile_native(base, root):
    p=root/"backbone-review"
    snapshot=json.loads((p/"snapshot.json").read_text())
    ledger=(p/"ledger.json").read_bytes()
    register=json.loads((p/"disclosures.json").read_text())
    result=project_disclosures(snapshot,ledger,register,p/"atlas.tsv")
    history=result["history"]
    data=deepcopy(base)
    byid={r["id"]:r for r in data["events"]}
    target_map={}
    for item in data["billColors"].values():
        m=re.fullmatch(r"(H\.R\.|S\.)\s+(\d+)",item["label"])
        if m:
            target_map[f"119:{'hr' if m[1]=='H.R.' else 's'}:{m[2]}"]=item["act"]
    target_map["119:hconres:126"]="Iran withdrawal"
    counts=Counter()
    for record in history.values():
        for act in {target_map[t] for t in record["targets"] if t in target_map}:
            counts[act]+=1
    # Exact official roll URL + same occurrence date: not a title-only alias.
    for lid,eid in ROLL_ALIASES.items():
        event=byid[lid]; record=history[eid]
        url=(event.get("recordedVote") or event["rollCall"])["source"]
        urls={x["url"] for x in record["evidence"]}
        rid=record["roll"]["id"]
        # House Clerk's two official renderings carry the same year/roll ID.
        house=re.fullmatch(r"https://clerk.house.gov/Votes/(2026)([0-9]+)",url)
        bound=url in urls or (house and rid=="119:house:2:"+house[2] and any(
            u in urls for u in (f"https://clerk.house.gov/evs/{house[1]}/roll{house[2]}",f"https://clerk.house.gov/evs/{house[1]}/roll{house[2]}.xml")))
        # Legacy Roll 339 cited the official index and named the roll, whereas
        # the canonical ledger carries the direct roll. Bind by exact number,
        # measure, question and recorded totals; upgrade to the direct source.
        roll=record["roll"]
        if lid=="fia-s1353-senate-concurred-dec20":
            exact="https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00339.htm"
            assert rid=="119:senate:2:339" and exact in urls and record["targets"]==["119:s:1353"]
            assert event["recordedVote"]["sourceLabel"].endswith("Roll 339")
            assert event["recordedVote"]["question"].casefold()==roll["question"].casefold()
            event["sources"].append(["Senate roll call 339",exact])
            event["recordedVote"]["source"]=exact
            event["recordedVote"]["sourceLabel"]="Senate roll call 339"
            url=exact;bound=True
        assert event["date"]==record["date"] and bound, (lid,eid)
        # Source data become the native vote's numbers; existing editorial
        # wording / interpretation remains intact. No roster dump on the UI.
        if event.get("rollCall"):
            legacy=event["rollCall"]
            assert rid=="119:house:2:"+str(legacy["number"])
            # Compare every historical position by official Bioguide ID, not
            # just a sum or current member name. Existing UI IDs remain stable.
            for display,role,field in (("yes","vote_yea","yea"),("no","vote_nay","nay"),
                    ("notVoting","vote_not_voting","not_voting"),("present","vote_present","present")):
                old={data["people"][i]["bioguide"] for i in legacy["roster"].get(display,[])}
                verified={r["actor_id"].split(":")[1] for r in record["actor_refs"] if r["role"]==role}
                assert old==verified and len(verified)==roll[field],(lid,display)
                assert sum(p.get(display,0) for p in legacy["byParty"].values())==roll[field]
        else:
            tally=event["recordedVote"]["tally"]
            yesno=re.search(r"(\d+) yes, (\d+) no",tally)
            assert yesno and tuple(map(int,yesno.groups()))==(roll["yea"],roll["nay"]), (lid,tally,roll["id"])
        event["backboneRoll"]={k:roll[k] for k in ("id","yea","nay","not_voting")}
        event["backboneEvidence"]=[{"event_id":eid,"method_id":record["method_id"],"targets":record["targets"],"roll_id":rid,"source":url}]
        if lid=="senate-2913-cloture-failed":
            vote_counts=Counter(a["role"] for a in record["actor_refs"])
            assert vote_counts=={"vote_yea":45,"vote_nay":50,"vote_not_voting":5}
            assert len({a["actor_id"] for a in record["actor_refs"]})==100
            event["backboneRoll"]["verifiedPositionCount"]=100
            event["recordedVote"]["sourceLabel"]="Official roll call · all 100 positions"
            proof=["Congressional Record · independently matched roll 300", "https://www.govinfo.gov/content/pkg/CREC-2026-12-09/html/CREC-2026-12-09-pt1-PgS6089-2.htm"]
            assert proof[1] in urls
            if proof not in event["sources"]:event["sources"].append(proof)
        if lid=="iran-withdrawal-house-passed":
            assert Counter(a["role"] for a in record["actor_refs"])=={"vote_yea":213,"vote_nay":208,"vote_not_voting":11}
            assert len({a["actor_id"] for a in record["actor_refs"]})==432
            event["backboneRoll"]["verifiedPositionCount"]=432
            event["recordedVote"]["sourceLabel"]="Official roll call · all 432 recorded positions"
    # The adopted June 4 rule deemed the previous question ordered.
    # Attach the actual procedural record to the existing passage inspector:
    # never invent an additional motion, vote, or transport.
    pq=history["119-hr2913-previous-question"]
    passed=byid["ukraine-house-passed"]
    assert pq["date"]==passed["date"] and pq["method_id"]==55
    assert pq["targets"]==["119:hr:2913"] and pq["custody"]["effect"]=="none"
    passed["backboneEvidence"].append(binding(pq))
    for source in source_rows(pq):
        if source not in passed["sources"]:passed["sources"].append(source)
    passed["means"]+=" Before final passage, the adopted rule deemed debate closed (the previous question ordered); the Chair announced this without a separate vote."
    # Bind existing public history to the independently retrieved exact
    # measure, date and action. Multiple referrals are one editorial badge,
    # never nine invented separate board movements.
    source_groups={
      "ukraine-bill-introduced":["119-hr2913-introduced"],
      "ukraine-introduced":[f"119-hr2913-referral-{c}" for c in ("hsfa00","hspw00","hlig00","hswm00","hsru00","hsju00","hsba00","hsas00","hsbu00")],
      "ukraine-rule-introduced":["119-hres518-introduced","119-hres518-referral-hsru00"],
      "ukraine-petition":["119-hres518-discharge-petition"],
      "ukraine-petition-threshold":["119-hres518-discharge-calendared"],
      "ukraine-senate-received":["119-hr2913-senate-receipt"],
      "ukraine-senate-first-reading":["119-hr2913-senate-reading-first"],
      "ukraine-senate-calendar":["119-hr2913-senate-reading-second","119-hr2913-senate-calendar"],
      "senate-procedure":["119-hr2913-senate-proceed-motion","119-hr2913-senate-cloture-filed"],
      "iran-withdrawal-house-introduced":["119-hconres126-introduced"],
      "iran-withdrawal-house-debate-consent":["119-hconres126-debate-order"],
      "fia-house-introduced":["119-hr11245-introduced"],
      "fia-house-referred":["119-hr11245-referral-hsju00","119-hr11245-referral-hlig00"],
    }
    for lid,ids in source_groups.items():
        old=byid[lid]; records=[history[i] for i in ids]
        assert all(old["date"]==r["date"] for r in records),(lid,ids)
        old["backboneEvidence"]=[binding(r) for r in records]
        for r in records:
            for source in source_rows(r):
                if source not in old["sources"]:old["sources"].append(source)
    # The source files establish the actual sequence, not extra final votes.
    # Keep the three existing editorial badges; enrich the inspector.
    filed=history["119-hr2913-senate-cloture-filed"]
    assert len(filed["args"]["sixteen_signers"])==17
    byid["senate-procedure"]["means"]+=" The Congressional Record lists 17 signers on the cloture petition (16 required). Signing it was not a vote."
    for native, ids, note in (
        ("senate-2913-cloture-failed",["119-hr2913-senate-lay-cloture-dec9","119-hr2913-senate-quorum-waiver-dec9","119-hr2913-senate-reconsideration"],
         " The Senate waived the mandatory quorum call by unanimous consent. Thune said he changed his vote to no so he could move to reconsider; the Chair entered his motion, but no reversal is established."),
        ("ukraine-discharge-vote",["119-hres518-discharge-notice","119-hres518-discharge-called","119-hres518-discharge-debate","119-hres518-discharge-voice-opinion","119-hres518-discharge-demand-yeas"],
         " Meeks gave notice, offered the motion, and the Chair allocated 10 minutes each to Meeks and Mast; both yielded back remaining time. The Chair initially thought the noes prevailed by voice; Meeks demanded a recorded vote, which superseded that preliminary opinion.")
    ):
        old=byid[native]
        for eid in ids:
            record=history[eid]
            assert old["date"]==record["date"] and record["custody"]["effect"]=="none"
            old["backboneEvidence"].append(binding(record))
            for source in source_rows(record):
                if source not in old["sources"]:old["sources"].append(source)
        old["means"]+=note
    # The two fully verified engine motions replace the native handoff hints
    # at their existing board records. No duplicate replay events are introduced.
    motions={s["forward"]["event_id"]:s["forward"] for day in result["timeline"] for s in day["stops"] if s["animate"]}
    route_aliases={"organ-house-referral":("119-hr1520-house-referral","organ","hd","hc","BILLS-119hr1520ih"),
                   "memorial-s1353-senate-referred":("119-s1353:referred-enr","s1353","sd","sc","BILLS-119s1353is")}
    for lid,(eid,bill,start,end,package) in route_aliases.items():
        old=byid[lid];record=history[eid];move=motions[eid]
        assert old["date"]==record["date"] and move["kind"]=="documented"
        assert (move["start"],move["end"],move["connectors"])==(start,end,[[start,end]])
        assert any(package in u for _,u in old["sources"]) and any(package in e["url"] for e in record["evidence"])
        old["backboneEvidence"]=[binding(record)]
        old["custodyRoute"]={"billKey":bill,"from":start,"to":end,"kind":"routing","label":old["title"]}
    # Published messages and official destination observations are not
    # continuous edition handoffs. Keep established native node positions,
    # but suppress legacy route animation on expressly unknown custody.
    def bind_observation(native,ids,bill,node,location,explanation):
        event=byid[native]
        records=[history[i] for i in ids]
        assert all(r["date"]==event["date"] for r in records)
        assert any(r["custody"]["effect"]=="unknown" for r in records)
        event["backboneEvidence"]=[binding(r) for r in records]
        event["backboneObservation"]={"billKey":bill,"node":node,"routeVerified":False,"observedLocation":location}
        event.pop("custodyRoute",None)
        event["means"]+=" "+explanation
        event["backboneCustodyContext"]=explanation
        event["custodyKind"]="procedure"
        marker={"icon":"procedure","label":event["title"]}
        if bill in data["billColors"]:marker["billKey"]=bill
        event.setdefault("boardMarker",marker)
        if "processLink" in event:
            link=event["processLink"];link.pop("handoff",None);link.pop("edges",None)
            link["explanation"]=explanation
        for r in records:
            for source in source_rows(r):
                if source not in event["sources"]:event["sources"].append(source)
        for frame in data["replay"]:
            if native in frame.get("records",[]):
                chip=frame.get("chipStatus",{}).get(bill,{})
                chip.pop("via",None)
    for native,ids,bill,node,loc,explanation,mid,body,proof in REVIEWED_OBSERVATION_BADGES:
        record=history[ids[0]]
        assert record["method_id"]==mid and any(v["url"]==proof for v in record["custody"]["evidence"]), native
        bind_observation(native,ids,bill,node,loc,explanation)
        measure=record["targets"][0].split(":")
        byid[native]["boardMarker"].setdefault("code",{"hr":"H.R.","s":"S."}[measure[1]]+" "+measure[2])
    bind_observation("organ-senate-referral",["119-hr1520-senate-receipt","119-hr1520-senate-read-twice","119-hr1520-senate-referral"],
                     "organ","sc","senate_committee","The referred Senate edition establishes HELP Committee as the observed destination. Exact intermediate custody and delivery route are unverified.")
    bind_observation("organ-house-funding-received-senate",["119-hr1520-senate-receive-dec","119-hr1520-senate-lay-message"],
                     "organ","sf","senate_desk_then_floor","The reading clerk delivered the House message at 1:59 p.m. Eastern; the message was later laid before the Senate. This verifies Senate receipt and floor consideration, not continuous text delivery.")
    bind_observation("fia-s1353-senate-received-dec17",["119-s1353:senate-receive-house-amendment","119-s1353:senate-hold-house-amendment"],
                     "s1353","sf","senate_desk","House reading clerk Mrs. Alli delivered the message at 12:35 a.m. Eastern. Held at the Senate desk; the floor-access card represents the receiving chamber, not floor debate or a verified text-delivery route.")
    bind_observation("ukraine-senate-received",["119-hr2913-senate-receipt"],
                     "ukraine","sf","senate_receipt","The Senate calendar print records June 8 receipt. This is the observed receiving chamber, not a verified continuous delivery route or Senate debate.")
    bind_observation("ukraine-senate-calendar",["119-hr2913-senate-reading-second","119-hr2913-senate-calendar"],
                     "ukraine","sf","senate_calendar","The July 20 second reading and Calendar No. 462 are documented; no committee referral or Senate debate is documented at this stop.")
    bind_observation("fia-house-referred",["119-hr11245-referral-hsju00","119-hr11245-referral-hlig00"],
                     "fia","hc","house_committee","The introduced text records both referrals on Dec. 8, but their exact delivery routes and times are unverified. This single committee position represents both referrals, not passage or a committee report.")
    bind_observation("iran-withdrawal-house-referred",["119-hconres126-house-referral"],
                     "iran-withdrawal","hc","house_committee","The introduced resolution names House Foreign Affairs; the exact delivery route is unverified. This is not a committee report or approval.")
    consent=byid["iran-withdrawal-house-debate-consent"]
    consent["processLink"].pop("edges",None)
    consent["custodyKind"]="procedure"
    bind_observation("iran-withdrawal-house-taken-up",["119-hconres126-taken-up","119-hconres126-debate-start","119-hconres126-remarks-extension","119-hconres126-debate-resumed"],
                     "iran-withdrawal","hf","house_floor","The House took up the separate resolution under a unanimous-consent order; one hour of debate was allocated among Mast, Meeks and Massie, with five legislative days to revise remarks. Resuming debate was not a second hour. No exact text-delivery route is established.")
    iran_vote=byid["iran-withdrawal-house-passed"]
    for eid in ("119-hconres126-previous-question","119-hconres126-voice-opinion","119-hconres126-demand-yeas","119-hconres126-reconsider-tabled"):
        record=history[eid]
        assert record["date"]==iran_vote["date"] and record["custody"]["effect"]=="none"
        iran_vote["backboneEvidence"].append(binding(record))
        for source in source_rows(record):
            if source not in iran_vote["sources"]:iran_vote["sources"].append(source)
    iran_vote["means"]+=" The prior order automatically closed debate; the initial voice opinion of noes was superseded by Massie's demand and the recorded 213–208 vote. Reconsideration was laid on the table, not a separate merits vote."
    bind_observation("iran-withdrawal-senate-referred",["119-hconres126-senate-receipt","119-hconres126-senate-referral"],
                     "iran-withdrawal","sc","senate_committee","The referred Senate edition documents Dec. 11 receipt and referral to Foreign Relations, but not an exact intermediate location or delivery route. There was no Senate approval at that stop.")
    # H.R.8800: enrich only existing editorial stops, preserve vote identity.
    oldprefix="119-hr8800-"
    intro=byid["house-ndaa-introduced"];intro["backboneEvidence"]=[binding(history[oldprefix+"introduced"])]
    bind_observation("house-ndaa-referral",[oldprefix+"primary-referral"],"house","hc","house_committee","The introduced edition verifies referral to Armed Services; exact delivery and intermediate custody remain unverified.")
    bind_observation("house-draft",[oldprefix+"file-report",oldprefix+"union-calendar"],
                     "house","hf","house_calendar","The June 15 committee-reported edition and Union Calendar 606 establish eligibility for floor consideration, not the start of debate. Actual intermediate delivery remains unverified.")
    bind_observation("senate-received-house",[oldprefix+"senate-receipt"],
                     "house","sf","senate_receipt","The House reading clerk Mrs. Cole delivered the message at 3:03 p.m. Eastern Sept. 14. This is receipt, not floor debate; the physical text-delivery route remains unverified.")
    def old_ndaa_group(native,keys,note):
        event=byid[native]
        for key in keys:
            record=history[oldprefix+key]
            assert event["date"]==record["date"]
            if record.get("roll"):
                rr=record["roll"]; url="https://clerk.house.gov/evs/2026/roll"+rr["id"].split(":")[-1]+".xml"
                positions=len({a["actor_id"] for a in record["actor_refs"] if a["role"].startswith("vote_")})
                assert positions==431
                event.setdefault("backboneRelatedRolls",[]).append({**{k:rr[k] for k in ("id","yea","nay","not_voting")},"source":url,"verifiedPositionCount":positions})
                bound={"event_id":record["event_id"],"method_id":record["method_id"],"targets":record["targets"],"roll_id":rr["id"],"source":url}
                sources=[["Official Clerk roll "+rr["id"].split(":")[-1]+" · all 431 recorded positions",url]]
            else:bound=binding(record);sources=source_rows(record)
            event.setdefault("backboneEvidence",[]).append(bound)
            for source in sources:
                if source not in event["sources"]:event["sources"].append(source)
        event["means"]+=" "+note
    old_ndaa_group("house-ndaa-rule-first",["rule1398-committee-order-report","rule1398-committee-rule-change-374","rule1398-committee-access-380"],
      "Rules voted 8–4 on June 29 to report the proposal. Formal filing and House Calendar placement were June 30. Committee denied floor access to Ryan's Iran military-funding restriction, 4–7; no House merits vote on that restriction.")
    # Distinguish the committee recommendation date from next-day filing.
    first=byid["house-ndaa-rule-first"]
    first["title"]="Rules Committee votes to report H.Res. 1398 for H.R. 8800"
    first["processLink"]["caption"]=first["title"]
    first["fact"]+=" The committee vote was June 29; H.Rept.119-718 was formally filed June 30."
    first["processLink"].pop("edges",None)
    old_ndaa_group("house-ndaa-rule-second",["rule1438-reported","rule1438-committee-order-report","rule1438-committee-access-397","rule1438-committee-rule-change-404"],
      "The committee voted 8–4 to report on July 20 and separately denied floor access to the Barrett 1957 AUMF repeal amendment, 4–8. These were committee procedure votes.")
    old_ndaa_group("house-ndaa-rule-rejected",["rule1398-pq-roll","rule1398-callup","rule1398-debate","rule1398-pq-motion","rule1398-pq-voice","rule1398-pq-demand","rule1398-rule-voice","rule1398-rule-demand","rule1398-reconsider-motion","rule1398-reconsider-voice","rule1398-reconsider-demand","rule1398-reconsider-postpone"],
      "House first ordered the previous question, 215–210 (roll 230), then rejected the rule 198–224 (roll 231). Reconsideration was postponed; the July 13 record-vote order was vacated and the motion tabled.")
    old_ndaa_group("house-ndaa-rule-adopted",["rule1438-pq-roll","rule1438-callup","rule1438-debate","rule1438-pq-motion","rule1438-pq-voice","rule1438-pq-demand","rule1438-pq-postpone","rule1438-pq-resume","rule1438-rule-voice","rule1438-rule-demand","rule1438-reconsider-tabled"],
      "House ordered the previous question 213–209 (roll 253), then adopted the rule 214–211 (roll 254). Neither was a vote on H.R. 8800 itself.")
    for lid in ("house-ndaa-rule-rejected","house-ndaa-rule-adopted"):
        byid[lid]["backboneRoll"]["verifiedPositionCount"]=431
    old_ndaa_group("house-passed",["rise-and-report","pq-rule","concur-amendments","engrossment-third-reading-ordered","third-reading","recommit-motion","recommit-voice","recommit-demand","recommit-roll277","passage-voice","passage-demand","passage-reconsider-tabled"],
        "Roll 277 rejected the separate recommittal motion, 213–216; roll 278 passed the bill, 216–212, with three not voting. The Committee of the Whole recommended amendments, and the House agreed to them en gros before final passage. Both complete 431-position rolls are retained. The recorded votes superseded preliminary voice opinions.")
    passed=byid["house-passed"];passed["backboneRoll"]["verifiedPositionCount"]=431
    passed["sources"].append(["Official Clerk roll 278 · all 431 recorded positions","https://clerk.house.gov/evs/2026/roll278.xml"])
    for native in ("luna-edits","luna-floor-319","luna-floor-320"):
        old_ndaa_group(native,["row-17-voice-result","concur-amendments"],
          "Part A items 319 and 320 were in Rogers en bloc amendment No. 5, agreed to by the Committee of the Whole; the House then adopted the reported amendments en gros. No separate named vote on either individual item is documented.")
        # Preserve distinct sourced item labels until a specific item-level
        # method story can be rendered; generic group headings would hide them.
        byid[native]["keepSpecificLegacyLabel"]=True
    # H.R. 11244 and its two failed rule routes: use existing editorial badges.
    # Keep all five Clerk rosters in the reviewed ledger; surface only concise
    # results and direct official source links on the board. No additional train.
    ndaa_prefix="119-hr11244-"
    def ndaa_group(native,keys,note=""):
        event=byid[native]
        for key in keys:
            eid=key if key.startswith("119-") else ndaa_prefix+key
            record=history[eid]
            assert event["date"]==record["date"],(native,eid)
            if record.get("roll"):
                rr=record["roll"]
                assert len({a["actor_id"] for a in record["actor_refs"] if a["role"].startswith("vote_")})==432
                url="https://clerk.house.gov/evs/2026/roll"+rr["id"].split(":")[-1]+".xml"
                assert any(v["url"]==url for v in record["evidence"])
                # One full-roster link, not 432 near-identical inspector links.
                bound={"event_id":eid,"method_id":record["method_id"],"targets":record["targets"],"roll_id":rr["id"],"source":url}
                if not event.get("backboneRoll"):
                    event["backboneRoll"]={k:rr[k] for k in ("id","yea","nay","not_voting")}
                    event["backboneRoll"]["verifiedPositionCount"]=432
                event.setdefault("backboneRelatedRolls",[]).append({"id":rr["id"],"yea":rr["yea"],"nay":rr["nay"],"not_voting":rr["not_voting"],"source":url,"verifiedPositionCount":432})
                sources=[["Official Clerk roll "+rr["id"].split(":")[-1]+" · all 432 recorded positions",url]]
            else:
                bound=binding(record);sources=source_rows(record)
            event.setdefault("backboneEvidence",[]).append(bound)
            for source in sources:
                if source not in event["sources"]:event["sources"].append(source)
        if note:event["means"]+=" "+note
    ndaa_group("ndaa-11244-published",["introduced"],"The introduced edition and BillStatus separately establish introduction on Dec. 8. Publication alone does not establish a custody transfer.")
    byid["ndaa-11244-published"]["processLink"].pop("edges",None)
    byid["ndaa-11244-published"]["custodyKind"]="procedure"
    bind_observation("ndaa-11244-house-referral",[ndaa_prefix+"primary-referral-armed-services",ndaa_prefix+"additional-referral-budget"],
                     "ndaa-compromise","hc","house_committee","Both referrals are verified on Dec. 8; the exact intermediate custody and delivery routes are not. Neither committee approved the bill at this stop.")
    ndaa_group("ndaa-11244-crow-rule-vote-430",["rule1691-committee-access-430"])
    ndaa_group("fia-warrant-rule-vote",["rule1691-committee-access-432"])
    ndaa_group("ndaa-11244-rule-recommended",["119-hr11245-rule1691-reported","rule1691-committee-order-report","rule1691-calendar","rule1691-committee-access-431"],
      "Rules also denied floor access to the Turner pension amendment, 5–6. A conditional direction to combine the two bills never took effect.")
    ndaa_group("ndaa-11244-rule-rejected",["119-hr11245-rule1691-rejected","rule1691-previous-question-roll350","rule1691-callup","rule1691-debate","rule1691-pq-motion","rule1691-voice-opinion","rule1691-demand","rule1691-postponed","rule1691-postponed-resumed","rule1691-reconsider-tabled"],
      "Before rejecting the rule, the House voted 212–210 to order the previous question (roll 350; 10 not voting). A preliminary voice opinion and postponed vote preceded that result. The two recorded votes were procedural, not merits votes.")
    ndaa_group("ndaa-11244-crow-rule-vote-439",["rule1699-committee-access-439"])
    ndaa_group("ndaa-1699-rule-recommended",["rule1699-reported","rule1699-committee-order-report","rule1699-calendar","rule1699-committee-access-440"],
      "Rules also denied floor access to Huffman’s land-transfer amendment, 3–7. The conditional H.R. 2306 route never took effect.")
    ndaa_group("ndaa-1699-previous-question",["rule1699-previous-question-roll358","rule1699-callup","rule1699-debate","rule1699-pq-motion","rule1699-voice-opinion","rule1699-demand","rule1699-postponed","rule1699-postponed-resumed"],
      "The earlier voice opinion was superseded by roll 358. Ordering the previous question was distinct from adopting the rule.")
    ndaa_group("ndaa-1699-rule-rejected",["rule1699-rejected","rule1699-reconsider-tabled"])
    ndaa_group("ndaa-11244-suspension-motion-dec16",["suspension-motion"],
      "The floor record points to Book II for the text as moved. Exact edition continuity with the introduced text remains unverified.")
    ndaa_group("ndaa-11244-fast-track-debate-dec16",["suspension-debate-start","suspension-general-leave","suspension-debate-resumed"],
      "Rogers and Smith each controlled 20 minutes; resuming debate was not a second allocation. General leave was granted without objection.")
    ndaa_group("ndaa-11244-vote-postponed-dec16",["suspension-postposed","suspension-voice-opinion","suspension-demand"],
      "The Chair provisionally believed two-thirds favored passage; Smith demanded yeas and nays, which superseded that opinion.")
    ndaa_group("ndaa-11244-suspension-failed-dec16",["suspension-roll366","suspension-resumed","suspension-reconsider-tabled"],
      "Roll 366 confirms 205 yes, 216 no and 11 not voting. Veasey's change is in the final tally; Omar’s stated intended no was not counted. The exact text as moved remains unverified; no House passage or Senate transfer occurred.")
    failed=byid["ndaa-11244-suspension-failed-dec16"]
    failed["recordedVote"]={"tally":"205 yes, 216 no, 11 not voting; two-thirds threshold not met.","source":"https://clerk.house.gov/evs/2026/roll366.xml","sourceLabel":"Official Clerk roll 366 · all 432 recorded positions"}
    # Source clocks are not independent exact event clocks; no new replay stops.
    # Nov 16 is the Clerk's notice of passage, not the Nov 17 receipt and desk hold.
    notice=byid["memorial-s1353-house-received"]
    notice_ids=["119-s1353:senate-message-transmit","119-s1353:house-senate-notice-nov16"]
    nr=[history[i] for i in notice_ids]
    assert all(r["date"]==notice["date"] and r["custody"]["effect"]=="none" for r in nr)
    notice["backboneEvidence"]=[binding(r) for r in nr]
    notice["backboneMessageOnly"]=True
    notice["custodyKind"]="procedure"
    notice["boardMarker"]={"icon":"procedure","billKey":"s1353","label":"Nov. 16 · House Clerk receives Senate passage notice"}
    notice["means"]="The Nov. 16 notice confirms Senate passage, not physical transfer of the bill. The House formally received and held it at the desk on Nov. 17."
    notice["backboneCustodyContext"]=notice["means"]
    notice["processLink"].pop("handoff",None);notice["processLink"].pop("edges",None)
    notice["processLink"]["caption"]="House Clerk receives Senate passage notice"
    notice["processLink"]["explanation"]=notice["means"]
    for r in nr:
        for source in source_rows(r):
            if source not in notice["sources"]:notice["sources"].append(source)
    for frame in data["replay"]:
        if notice["id"] in frame.get("records",[]):
            frame["label"]="House Clerk receives Senate passage notice"
            frame["note"]=notice["means"]
    receipt_ids=["119-s1353:house-receipt","119-s1353:house-desk-hold"]
    rr=[history[i] for i in receipt_ids]
    assert all(r["date"]=="2026-11-17" and r["custody"]["effect"]=="unknown" for r in rr)
    assert rr[1]["custody"]["positions"][0]["after"]["location"]=="house_desk"
    house_desk={"id":"v2-s1353-house-desk-nov17","lane":"s1353","track":"S. 1353 · Memorial bill",
      "date":"2026-11-17","title":"S. 1353 · House receives bill and holds it at the desk",
      "actor":"House of Representatives","status":"Receipt and desk hold · date only",
      "fact":"The House received S. 1353 and held it at the desk on Nov. 17. The Clerk had received notice of Senate passage the day before.",
      "backboneCustodyContext":"House desk observed; exact delivery route unverified. No floor debate at receipt.",
      "means":"House floor-access represents the observed House desk location; no floor debate, referral, or verified physical transfer route is established.",
      "why":"Separates the passage notification from receipt of the measure, before the later surveillance rewrite.",
      "terms":["s1353"],"sharedActs":["Memorial","FIA"],"custodyKind":"procedure",
      "boardMarker":{"icon":"procedure","billKey":"s1353","code":"S. 1353","label":"House receives S. 1353 · held at desk"},
      "sources":[list(s) for s in sorted({tuple(s) for r in rr for s in source_rows(r)})],
      "backboneEvidence":[binding(r) for r in rr],
      "backboneObservation":{"billKey":"s1353","node":"hf","routeVerified":False,"observedLocation":"house_desk"}}
    # Source-bound editorial grouping: five written submissions and five
    # dispositions, not another vote or a fictitious ordered action.
    members=[history[i] for i in AMEND_IDS]
    assert all(r["date"]=="2026-12-18" and "119:s:1353" in r["targets"] and r["custody"]["effect"]=="none" for r in members)
    assert [r["method_id"] for r in members]==[308,309]*5
    group={"id":AMEND_NATIVE,"lane":"s1353","track":"S. 1353 · House surveillance amendment","date":"2026-12-18",
      "title":"S. 1353 · Five additional written amendments",
      "actor":"Senators Wyden, Duckworth and Lee","status":"Written submissions · no amendment votes",
      "authorship":"Each proposal is attributed in the Congressional Record; this badge groups separate source records.",
      "fact":"Five additional amendments (7134, 7135, 7136, 7138, 7139) were submitted and ordered to lie on the table. Amendment 7137 is recorded separately.",
      "why":"Shows the other documented attempts to amend the surveillance carrier, without filling the board with routine submission badges.",
      "means":"These were written proposals, not five votes or adopted amendments. No custody movement is established. Same-day order is not inferred.",
      "terms":["s1353"],"sharedActs":["Memorial","FIA"],"custodyKind":"procedure",
      "boardMarker":{"icon":"amendment","code":"S. 1353","billKey":"s1353","label":"S. 1353 · Five additional written amendments"},
      "sources":list({tuple(s) for r in members for s in source_rows(r)}),
      "backboneEvidence":[binding(r) for r in members],"backboneEditorialGroup":True}
    group["sources"]=[list(s) for s in sorted(group["sources"])]
    # Verified endpoint but unknown sender/route: record position, not movement.
    record=history[PRESENT]
    assert record["method_id"]==470 and record["date"]=="2026-12-21" and record["time_precision"]=="day"
    assert record["custody"]["effect"]=="unknown"
    position=record["custody"]["positions"][0]
    assert position["before"] is None and position["after"]=={"measure":"119:s:1353","location":"president"} and not position["continuity_verified"]
    present={"id":PRESENT_NATIVE,"lane":"s1353","track":"S. 1353 · House surveillance amendment",
      "date":record["date"],"title":"S. 1353 · Presented to the President","actor":"President of the United States (recipient)",
      "status":"Presentment documented · date only","authorship":"House Calendar confirms the date; sender and exact delivery time remain unknown.",
      "fact":record["summary"],"why":"Both chambers agreed to the text. Presidential action is now the next step; the official calendar confirms presentment, not enactment.",
      "means":"The President received the enrolled measure on Dec. 21. The sender, departure point, exact time and delivery route are unverified. The board shows the observed destination without inventing a transfer animation or the order of other Dec. 21 actions.",
      "terms":["s1353"],"sharedActs":["Memorial","FIA"],"custodyKind":"procedure",
      "boardMarker":{"icon":"procedure","billKey":"s1353","code":"S. 1353","label":"S. 1353 · Presented to the President"},
      "custodyWatchReason":"Watch for verified presidential action; signature and enactment remain unverified.",
      "sources":source_rows(record),"backboneEvidence":[binding(record)],
      "backboneObservation":{"billKey":"s1353","node":"pr","routeVerified":False}}
    # Enrollment signatures and presentment have independent dates, but no
    # verified transfer path or exact signature/delivery times.
    hr=history[HR_PRESENT]; signed=history[HR_SIGNED]
    officers=[history[i] for i in HR_OFFICERS]
    for r,date,method,location in ((hr,"2026-12-11",470,"president"),(signed,"2026-12-12",471,"law")):
        assert r["date"]==date and r["method_id"]==method and r["time_precision"]=="day"
        assert r["targets"]==["119:hr:1520"] and r["custody"]["effect"]=="unknown"
        pos=r["custody"]["positions"][0]
        assert pos["before"] is None and pos["after"]=={"measure":"119:hr:1520","location":location} and not pos["continuity_verified"]
    assert [r["method_id"] for r in officers]==[464,465]
    assert all(r["date"]==hr["date"] and r["targets"]==hr["targets"] and r["custody"]["effect"]=="none" for r in officers)
    hr_present={"id":HR_PRESENT_NATIVE,"lane":"organ","track":"Presidential presentment","date":hr["date"],
      "title":"H.R. 1520 · Presented to the President","actor":"President of the United States (recipient)",
      "status":"Presentment documented · date only",
      "authorship":"The Clerk confirms presentment; the Congressional Record confirms the enrollment signatures.",
      "fact":"The Speaker and acting president pro tempore Jerry Moran signed the enrolled bill on Dec. 11. The Clerk confirms the bill was presented to the President that day.",
      "why":"Both chambers agreed to the stopgap. Presentment is a distinct documented step before presidential signing.",
      "means":"The sender, departure point, exact delivery route and signing times remain unverified. The board records the observed destination, not an inferred transfer. The House message time is not a signature timestamp.",
      "terms":["hr1520"],"custodyKind":"procedure","custodyOnly":True,
      "boardMarker":{"icon":"procedure","billKey":"organ","code":"H.R. 1520","label":"H.R. 1520 · Presented to the President"},
      "sources":[list(x) for x in sorted({tuple(s) for r in [hr,*officers] for s in source_rows(r)})],
      "backboneEvidence":[binding(r) for r in [hr,*officers]],
      "backboneObservation":{"billKey":"organ","node":"pr","routeVerified":False}}
    old=byid["organ-stopgap-signed"]
    assert old["date"]==signed["date"] and any(url in {e["url"] for e in signed["evidence"]} for _,url in old["sources"])
    old["backboneEvidence"]=[binding(signed)]
    old["backboneObservation"]={"billKey":"organ","node":"law","routeVerified":False,"enactment":True}
    old["means"]+=" The exact signature time and continuity of the delivered text are unverified; the legal outcome is documented, not a physical transfer."
    old["boardMarker"].pop("connector",None)
    old["processLink"]["edges"]=[]
    for stop in data["replay"]:
        if old["id"] in stop["records"]:
            stop["chipStatus"]["organ"]["via"]=[]
    # Editorial second Rules meeting: one badge for the consequential access
    # decision and separate report recommendation. Not a House amendment vote.
    access,report=[history[i] for i in FIA_RULE_IDS]
    assert [r["method_id"] for r in (access,report)]==[41,42]
    assert all(r["date"]=="2026-12-14" and r["custody"]["effect"]=="none" for r in (access,report))
    assert [Counter(a["role"] for a in r["actor_refs"]) for r in (access,report)]==[
      Counter(vote_yea=5,vote_nay=6,motion_mover=1),Counter(vote_yea=7,vote_nay=4,motion_mover=1)]
    report_url="https://www.govinfo.gov/content/pkg/CRPT-119hrpt933/html/CRPT-119hrpt933.htm"
    rules_url="https://rules.house.gov/bill/119/hr-11245"
    assert all({report_url,rules_url}<={e["url"] for e in r["evidence"]} for r in (access,report))
    fia_rule={"id":FIA_RULE_NATIVE,"lane":"fia","track":"H.R. 11245 · Second Rules Committee meeting",
      "date":"2026-12-14","title":"Rules again blocks warrant-amendment floor access, 5–6",
      "actor":"House Committee on Rules","status":"Two committee votes · no House adoption documented",
      "authorship":"House Report 119-933 records the motions and member votes; exact vote times are unverified.",
      "fact":"Rep. McGovern moved to allow the House to consider Rep. Scanlon’s warrant amendment No. 5; Rules rejected the motion, 5–6 (vote 437). Separately, Rules recommended H.Res. 1700 by 7–4 (vote 438).",
      "why":"A second attempt to allow a warrant requirement for certain searches of U.S.-person communications collected under FISA Section 702 was blocked in committee.",
      "means":"The proposed closed rule would shorten the extension’s sunset from Dec. 31, 2029 to Sept. 30, 2027 via Crawford’s conditional amendment. The report is not House adoption, passage of H.R. 11245, or enactment. The 5–6 vote was about eligibility for a floor vote, not the amendment itself. The earlier Dec. 9 tie remains separate.",
      "terms":["hr11245"],"custodyKind":"procedure","backboneEditorialGroup":True,
      "boardMarker":{"icon":"vote","code":"H.R. 11245","billKey":"fia","label":"Dec. 14 · Rules again blocks warrant-amendment floor access, 5–6"},
      "processLink":{"nodes":["house-floor-access"],"caption":"Rules again denied amendment access","explanation":"Committee decisions only; no demonstrated House adoption or custody movement."},
      "sources":[["House Report 119-933 · Votes 437 and 438",report_url],["Rules Committee · H.R. 11245, Rule II",rules_url]],
      "backboneEvidence":[binding(access),binding(report)]}
    # The released v1 record and the local v2 record document one event.
    # Keep the published deep-link ID, v1 sources/decision context, and the
    # canonical evidence binding; never add a second timeline stop.
    additions=[group,hr_present,fia_rule,house_desk]
    if PRESENT_NATIVE in byid:
        previous=byid[PRESENT_NATIVE]
        why, sources, title=previous["why"],previous["sources"],previous["title"]
        previous.update(present)
        previous["title"]=title
        previous["why"]=why
        previous["sources"]=[list(x) for x in sorted({tuple(x) for x in sources+present["sources"]})]
        previous["companionRecord"]="v2-s1353-presented-dec21"
    else:
        additions.append(present)
    data["events"] += additions
    for event in additions:
        data["replay"].append({"records":[event["id"]],"label":event["title"],"auditNew":True,"appendProvisionIndex":True,"note":event["means"]})
    # A later public print is not a new receipt or return to the enrolling clerk.
    enrolled=byid["fia-s1353-enrolled-dec22"]
    enrolled["backbonePublicationOnly"]=True
    enrolled_record=history["119-s1353:enrolled-print-observed"]
    assert enrolled_record["method_id"]==1000 and enrolled_record["date"]==enrolled["date"] and enrolled_record["custody"]["effect"]=="none"
    enrolled["backboneEvidence"]=[binding(enrolled_record)]
    for source in source_rows(enrolled_record):
        if source not in enrolled["sources"]:enrolled["sources"].append(source)
    enrolled["custodyWatchReason"]="Presented Dec. 21 according to the House Calendar. Watch for verified presidential action; publication alone is not enactment."
    # Keep all gap identities and evidence, but only disclose on demand.
    gaps=[]
    for gid,g in sorted(result["disclosure_register"]["gaps"].items()):
        h=history[g["event_id"]]
        gaps.append({"id":gid,"date":h["date"],"label":h["summary"],"status":g["status"],"known":g["known"],"missing":g["missing"],"sources":source_rows(h)})
    audit=json.loads(ledger)["audit"]["dec25_hr8800_review"]
    pending_source_rows=[{"id":k,"date":v["raw"]["date"],"label":v["raw"]["description"],"missing":v["reason"],"source":"https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr8800.xml"} for k,v in audit["unclassified_source_rows"].items()]
    data["backbone"]={"pendingSourceRows":pending_source_rows,"status":"reviewed_inventory_partial","archive":ARCHIVE,"ledger_sha256":hashlib.sha256(ledger).hexdigest(),
        "recordCount":len(history),"classifiedCount":sum(r["method_id"] is not None for r in history.values()),"gapCount":len(gaps),
        "sourceCounts":dict(sorted(counts.items())),"gaps":gaps,"aliases":ROLL_ALIASES,
        "editorialGroups":{AMEND_NATIVE:AMEND_IDS,PRESENT_NATIVE:[PRESENT],HR_PRESENT_NATIVE:[HR_PRESENT,*HR_OFFICERS],FIA_RULE_NATIVE:FIA_RULE_IDS},
        "coverageNote":"The board highlights consequential actions. All 1,396 canonical events in this reviewed inventory are method-classified. The H.Res. 518 discharge action alias remains preserved. H.Con.Res. 126 accounts for all 13 top-level BillStatus rows plus independently verified floor detail, including all 432 positions on roll 354. H.R. 11244 and H.Res. 1691/1699 account for 39 top-level source rows, including five complete House roll rosters (2,160 positions). Two shared rule IDs are retained, seven committee vote tables preserved, and four new custody gaps disclosed. Exact suspension text-as-moved and counts supporting recorded-vote demands remain unverified. H.R. 8800 and H.Res. 1398/1438 have 104 of 108 official action rows mapped, with four exact source rows awaiting method review. All 25 roll calls, 10,875 recorded positions and 13 relevant Rules Committee vote tables are preserved, including Committee of the Whole delegates; six additional custody gaps are disclosed. This is not exhaustive Congressional coverage. The Ukraine and standalone FIA bill-status ledgers account for all 50 top-level source rows (including related H.Res. 518), but the exact discharge signature count and support for the rule recorded-vote demand are unverified; further detail, identity and custody gaps remain. The public Git Congress archive contains available text history, not yet the entire ledger."}
    with (p/"atlas.tsv").open(encoding="utf-8-sig",newline="") as f:
        atlas={int(r[0]):r for r in list(csv.reader(f,delimiter="\t"))[1:]}
    people={v["bioguide"]:v for v in data["people"].values() if v.get("bioguide")}
    for event in data["events"]:
        stories=[]
        for bound in event.get("backboneEvidence",[]):
            record=history.get(bound["event_id"])
            if not record:continue
            story=method_story(record,event,atlas,target_map,people,data["billColors"].get(event.get("lane"),{}).get("act"))
            if story:stories.append(story)
        if stories and not event.get("keepSpecificLegacyLabel"):event["v2MethodStories"]=stories
    # Preserve the exact atlas explanation and secondary action stories.
    for native,ids,bill,node,loc,explanation,mid,body,proof in REVIEWED_OBSERVATION_BADGES:
        story=byid[native]["v2MethodStories"][0]
        assert story["event_id"]==ids[0] and story["method_id"]==mid
        story["atlasExplanation"]=atlas[mid][5]
        stamp,act,code,_=story["text"].split(" · ",3)
        if native=="fia-s1353-senate-taken-up-dec17":act="Memorial + FIA"
        story["text"]=" · ".join((stamp,act,code,story["heading"]+": "+body))
        story["source"]=proof
    # Editorially compress verified non-custody actions by exact record ID,
    # primary-source locator, measure, date and atlas method. Preserve actions
    # and their amendment IDs, rather than generic prose that obscures outcomes.
    for native,eid,target,mid,proof,body,*extra in REVIEWED_ACTION_BADGES:
        event=byid[native]; record=history[eid]
        assert not event.get("backboneEvidence"), native
        assert event["date"]==record["date"] and target in record["targets"] and record["method_id"]==mid, native
        assert record["custody"]["effect"]=="none" and not record.get("roll"), native
        specific=[v for v in record["custody"]["evidence"] if v["url"]==proof]
        assert specific and any(v["url"]==proof for v in record["evidence"]), native
        for v in specific:
            source=[v["locator"],v["url"]]
            if source not in event["sources"]:event["sources"].append(source)
        event["backboneEvidence"]=[binding(record)]
        story=method_story(record,event,atlas,target_map,people,data["billColors"].get(event.get("lane"),{}).get("act"))
        assert story is not None, native
        stamp=story["text"].split(" · ",1)[0]
        code,act=(extra+[None,None])[:2]
        if code:
            number=code.split()[-1]
            assert code.startswith("S.Amdt. ") and (("119:samdt:"+number) in str(record["args"]) or ("S.Amdt."+number) in str(record["args"])), native
        else:
            code=({"hr":"H.R.","s":"S.","hconres":"H.Con.Res."}[target.split(":")[1]])+" "+target.split(":")[2]
        story["atlasExplanation"]=atlas[mid][5]
        story["text"]=" · ".join((stamp,act or target_map.get(target,"N/A"),code,story["heading"]+": "+body))
        story["source"]=proof
        event["v2MethodStories"]=[story]
    # The published House combination is a version boundary, not a change
    # to S.1353's filter ownership or to the earlier memorial-only editions.
    # Apply the same visible namespace to atlas-bound and legacy record faces,
    # including the grouped submission, presentment and enrollment records.
    splice=byid["fia-s1353-house-text-dec16"]["date"]
    assert splice=="2026-12-16"
    for event in data["events"]:
        if event.get("lane")=="s1353" and event.get("date","")>=splice:
            event["v2ActNamespace"]="FIA + Memorial"
            for story in event.get("v2MethodStories",[]):
                stamp,_,code,description=story["text"].split(" · ",3)
                story["text"]=" · ".join((stamp,event["v2ActNamespace"],code,description))
    data["backbone"]["nativeVersion"]="v.2.0.0"
    data["backbone"]["methodBadgeCoverage"]={"bound":sum(bool(e.get("v2MethodStories")) for e in data["events"]),"nativeRecords":len(data["events"])}
    assert len({i["id"] for i in data["events"]})==len(data["events"])
    return data
