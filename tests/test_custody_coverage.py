"""A discovered middle event must not truncate the audit's official timeline."""
from copy import deepcopy
import json
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

from scripts.check_custody_coverage import reconcile

ROOT = Path(__file__).resolve().parents[1]
KEY = '119:hconres:126'
RULES = json.loads((ROOT / 'docs' / 'custody-coverage.json').read_text())[KEY]
DATA = json.loads((ROOT / 'watch' / 'data.json').read_text())
INTRO = 'iran-withdrawal-house-introduced'
PASSAGE = 'iran-withdrawal-house-passed'
RECEIPT = 'iran-withdrawal-senate-referred'


def records(rows, *, bill_number='126', latest=None):
    root = ET.Element('billStatus')
    bill = ET.SubElement(root, 'bill')
    for field, value in [('congress', '119'), ('type', 'HCONRES'), ('number', bill_number),
                         ('introducedDate', '2026-11-10')]:
        ET.SubElement(bill, field).text = value
    actions = ET.SubElement(bill, 'actions')
    for row in rows:
        action = ET.SubElement(actions, 'item')
        ET.SubElement(action, 'actionDate').text = row['date']
        ET.SubElement(action, 'actionCode').text = row.get('code')
        ET.SubElement(action, 'text').text = row['text']
    last = latest or sorted(rows, key=lambda row: row['date'])[-1]
    action = ET.SubElement(bill, 'latestAction')
    ET.SubElement(action, 'actionDate').text = last['date']
    ET.SubElement(action, 'text').text = last['text']
    return ET.tostring(root)


class CustodyCoverageTests(unittest.TestCase):
    def test_verified_full_history_is_covered_but_active(self):
        rows = RULES['actions']
        output = reconcile(KEY, records(rows + [rows[0]]), DATA, RULES)
        self.assertEqual(output['checked_from'], '2026-11-10')
        self.assertEqual(output['official_latest'], '2026-12-11')
        self.assertIn(RECEIPT, output['board_events_matched'])
        self.assertEqual(output['gaps'], [])
        self.assertEqual(output['lifecycle'], 'continue-monitoring')

    def test_passage_never_stands_in_for_receipt(self):
        board = deepcopy(DATA)
        for stop in board['replay']:
            stop['records'] = [event for event in stop['records'] if event != RECEIPT]
        output = reconcile(KEY, records(RULES['actions']), board, RULES)
        self.assertIn(PASSAGE, output['board_events_matched'])
        self.assertEqual([(gap['issue'], gap['event']) for gap in output['gaps']],
                         [('missing-board-replay-event', RECEIPT)])

    def test_new_action_requires_review_even_with_same_code(self):
        previous = RULES['actions'][-1]
        new = dict(previous, text='Received in the Senate and held at the desk.')
        output = reconcile(KEY, records(RULES['actions'][:-1]+[new]), DATA, RULES)
        self.assertEqual(output['gaps'][0]['issue'], 'review-unmapped-official-action')

    def test_disappearing_reviewed_event_does_not_silently_pass(self):
        rows = [row for row in RULES['actions'] if row.get('event') != INTRO]
        output = reconcile(KEY, records(rows), DATA, RULES)
        self.assertEqual(output['coverage'], 'review-needed')
        self.assertEqual(output['gaps'][0]['issue'], 'previously-reviewed-action-missing-from-source')

    def test_missing_origin_or_mismatched_measure_is_not_covered(self):
        with self.assertRaises(ValueError):
            reconcile(KEY, records(RULES['actions'][2:]), DATA, RULES)
        with self.assertRaises(ValueError):
            reconcile(KEY, records(RULES['actions'], bill_number='128'), DATA, RULES)
        with self.assertRaises(ValueError):
            reconcile(KEY, records(RULES['actions'][:-1], latest=RULES['actions'][-1]), DATA, RULES)
