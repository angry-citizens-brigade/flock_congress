"""Read-only comparison of a measure's whole GovInfo history with board replay."""
import argparse
from datetime import date
import json
from pathlib import Path
import re
import sys
from urllib.request import urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / 'docs' / 'custody-coverage.json'
MAX_BYTES = 8 * 1024 * 1024
MEASURE = re.compile(r'([1-9][0-9]*):(hr|s|hjres|sjres|hconres|sconres|hres|sres):([1-9][0-9]*)')


def parse_id(measure):
    parts = MEASURE.fullmatch(measure)
    if parts is None:
        raise ValueError('Use congress:type:number, e.g. 119:hconres:126.')
    return parts.groups()


def official_url(measure):
    congress, kind, number = parse_id(measure)
    return f'https://www.govinfo.gov/bulkdata/BILLSTATUS/{congress}/{kind}/BILLSTATUS-{congress}{kind}{number}.xml'


def rows_from_xml(measure, contents):
    congress, kind, number = parse_id(measure)
    bill = ET.fromstring(contents).find('bill')
    if bill is None or (bill.findtext('congress'), bill.findtext('type', '').lower(),
                        bill.findtext('number')) != (congress, kind, number):
        raise ValueError('The official response does not identify the requested measure.')
    def key(row):
        day = row.findtext('actionDate', '')
        date.fromisoformat(day)
        return (day, row.findtext('actionTime', ''), row.findtext('actionCode', ''),
                row.findtext('type', ''), ' '.join(row.findtext('text', '').split()))
    rows = sorted(set(map(key, bill.findall('./actions/item'))))
    latest = bill.find('latestAction')
    introduced = bill.findtext('introducedDate')
    if not rows or latest is None or not introduced or rows[0][0] > introduced:
        raise ValueError('The official response does not cover introduction through latest action.')
    latest_day = latest.findtext('actionDate')
    latest_text = ' '.join(latest.findtext('text', '').split())
    if not latest_text or rows[-1][0] != latest_day or not any(
        row[0] == latest_day and row[-1] == latest_text for row in rows
    ):
        raise ValueError('Latest-action headline is not accounted for in the full official history.')
    return rows


def reconcile(measure, contents, board, rules):
    rows = rows_from_xml(measure, contents)
    events = {e['id']: e for e in board['events']}
    stops = {event_id for stop in board['replay'] for event_id in stop.get('records', [])}
    matched = set()
    reviewed = set()
    gaps = []
    for day, clock, code, kind, wording in rows:
        record = dict(date=day, time=clock or None, code=code or None, type=kind, action=wording)
        matches = [
            (index, row) for index, row in enumerate(rules['actions'])
            if row['date'] == day and row.get('code', '') == code
            and wording == row['text']
        ]
        if len(matches) != 1:
            gaps.append(dict(record, issue='review-unmapped-official-action'))
            continue
        index, match = matches[0]
        reviewed.add(index)
        event_id = match.get('event')
        if not event_id:  # Intentional treatment recorded for exact dated detail only.
            if not match.get('covered_by') or not match.get('reason'):
                raise ValueError('An official record may not be silently skipped.')
            event_id = match['covered_by']
        event = events.get(event_id)
        if (not event or event.get('lane') != rules['lane'] or event['date'] != day or
            not event.get('sources') or event_id not in stops):
            gaps.append(dict(record, issue='missing-board-replay-event', event=event_id))
        else:
            matched.add(event_id)
    for index, row in enumerate(rules['actions']):
        if index not in reviewed:
            gaps.append(dict(date=row['date'], code=row.get('code'), action=row['text'],
                             issue='previously-reviewed-action-missing-from-source'))
    # A recorded expiry/disposition is separate from completeness of the action history.
    terminal = rules.get('terminal_event')
    return {
        'measure': measure, 'source': official_url(measure), 'checked_from': rows[0][0],
        'official_latest': rows[-1][0], 'board_events_matched': sorted(matched),
        'coverage': 'review-needed' if gaps else 'matched-through-latest-official-action',
        'lifecycle': 'terminal-reviewed' if terminal in matched else 'continue-monitoring',
        'gaps': gaps,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('measure', help='Full identifier, e.g. 119:hconres:126')
    parser.add_argument('--xml', type=Path, help='Use a saved official GovInfo XML response')
    parser.add_argument('--board', type=Path, default=ROOT / 'watch' / 'data.json')
    args = parser.parse_args()
    try:
        source = official_url(args.measure)
        registry = json.loads(REGISTRY.read_text())
        if args.measure not in registry:
            raise ValueError('No reviewed action mappings exist for this measure yet; onboard it before claiming coverage.')
        if args.xml:
            with args.xml.open('rb') as response:
                contents = response.read(MAX_BYTES+1)
        else:
            with urlopen(source, timeout=20) as response:
                if response.geturl() != source:
                    raise ValueError('Official status URL redirected; review before using.')
                contents = response.read(MAX_BYTES+1)
        if len(contents) > MAX_BYTES:
            raise ValueError('Response exceeds the bounded XML size.')
        result = reconcile(args.measure, contents, json.loads(args.board.read_text()), registry[args.measure])
    except (OSError, ValueError, KeyError, ET.ParseError) as exc:
        print(f'Coverage unverified: {exc}', file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 1 if result['gaps'] else 0


if __name__ == '__main__':
    sys.exit(main())
