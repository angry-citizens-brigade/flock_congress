from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse,parse_qs
import hashlib
import unittest

ROOT=Path(__file__).resolve().parents[1]
PAGE=ROOT/"watch"/"explorer.html"
CC={"massie.press@mail.house.gov","press@sanders.senate.gov","ro.khanna@mail.house.gov","ethicscommittee@mail.house.gov"}
SUBJECT="Request for ethics review under House Rule XXIII: Rep. Mike Rogers"

class CTAParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.inside=False; self.depth=0; self.attrs={}; self.actions=[]; self.text=[]
        self.inside_email=False; self.email_depth=0; self.bold=0; self.links=0
        self.inside_plain=False; self.plain=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=="details" and a.get("id")=="rogers-ethics-cta":
            self.inside=True; self.attrs=a; self.depth=1
        elif self.inside and tag=="details": self.depth+=1
        if not self.inside: return
        if "data-rogers-open" in a: self.actions.append((tag,a))
        if "data-rogers-email" in a:
            self.inside_email=True; self.email_depth=1
        elif self.inside_email:
            if tag=="div": self.email_depth+=1
            if tag=="strong": self.bold+=1
            if tag=="a" and "href" in a: self.links+=1
        if "data-rogers-plain" in a: self.inside_plain=True
    def handle_endtag(self,tag):
        if self.inside and tag=="details":
            self.depth-=1
            if self.depth==0: self.inside=False
        if self.inside_email and tag=="div":
            self.email_depth-=1
            if self.email_depth==0: self.inside_email=False
        if self.inside_plain and tag=="textarea": self.inside_plain=False
    def handle_data(self,data):
        if self.inside: self.text.append(data)
        if self.inside_plain: self.plain.append(data)

class RogersCTA(unittest.TestCase):
    def setUp(self):
        self.doc=CTAParser(); self.doc.feed(PAGE.read_text(encoding="utf-8"))
    def test_original_message_remains_collapsed_with_review_controls(self):
        self.assertIn("Got a few seconds to make a difference?",self.doc.text)
        self.assertNotIn("open",self.doc.attrs)
        self.assertEqual(self.doc.bold,27)
        self.assertEqual(self.doc.links,38)
        exact="".join(self.doc.plain)
        self.assertIn("To the Office of Congressional Conduct:",exact)
        self.assertIn("Acknowledge receipt, provide a reference number",exact)
        self.assertIn("24. George Santos:",exact)
        self.assertIn("No email is sent by this site.","".join(self.doc.text))
    def test_cta_does_not_displace_the_initial_phone_board(self):
        source=PAGE.read_text(encoding="utf-8")
        self.assertLess(source.index('class="flow-viewport"'),source.index('id="rogers-ethics-cta"'))
        self.assertLess(source.index('id="rogers-ethics-cta"'),source.index('class="dated-records-row"'))

    def test_all_three_compose_links_are_prefilled_but_never_send(self):
        self.assertEqual(len(self.doc.actions),3)
        for tag,attrs in self.doc.actions:
            self.assertEqual(tag,"a")
            uri=urlparse(attrs["href"])
            p=parse_qs(uri.query)
            if uri.scheme=="mailto":
                self.assertEqual(uri.path,"conduct@mail.house.gov")
                got=p["cc"][0].split(","); subject=p["subject"][0]
            else:
                self.assertEqual(uri.scheme,"https")
                self.assertIn(uri.hostname,{"mail.google.com","outlook.live.com"})
                self.assertEqual(p["to"],["conduct@mail.house.gov"])
                got=p["cc"][0].split(";" if uri.hostname=="outlook.live.com" else ",")
                subject=p["subject" if uri.hostname=="outlook.live.com" else "su"][0]
                self.assertEqual(attrs["target"],"_blank")
                self.assertIn("noopener",attrs["rel"])
            self.assertEqual(set(got),CC)
            self.assertEqual(subject,SUBJECT)
            self.assertNotIn("body",p)
