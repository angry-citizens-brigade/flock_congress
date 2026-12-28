import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
DEPLOY = ROOT / "scripts" / "deploy_pages.sh"
SHA = "a" * 40
MOVED = "b" * 40

class PrivateDeployTest(unittest.TestCase):
    def run_deploy(self, target="staging", first=SHA, second=SHA, token=True, promote=False, transform=True):
        with tempfile.TemporaryDirectory() as temp:
            p = Path(temp)
            mocks = {
                "git": 'test "$*" = "rev-parse HEAD" || exit 91; printf "%s\\n" "$GITHUB_SHA"',
                "gh": '''[ "$GH_TOKEN" = fixture-token ] || exit 92
[ "$1 $2 $3 $4" = "api --hostname github.com repos/angry-citizens-brigade/flock_congress/git/ref/heads/main" ] || exit 93
if [ -f "$TEST_ROOT/checked" ]; then result=$SECOND; else result=$FIRST; touch "$TEST_ROOT/checked"; fi
[ "$result" != fail ] || exit 94
printf '%s\\n' "$result"''',
                "python3": '''if [ "$1" = -c ]; then printf '%s\\n' main; fi
if [ "$1" = scripts/prepare_pages_upload.py ]; then
  [ "$TRANSFORM" = true ] || exit 96
  [ "$2" = dist ] && [ "$4" = "$GITHUB_SHA" ] || exit 97
  mkdir -p "$3"
fi''',
                "npx": '''[ -z "${FLOCK_GITHUB_TOKEN+x}${GH_TOKEN+x}${GITHUB_TOKEN+x}" ] || exit 95
[ "$4" = deploy ] && [ -d "$5" ] && [ "$5" != dist ] || exit 98
printf '%s\\n' "$*" > "$TEST_ROOT/uploaded"''',
            }
            for k, body in mocks.items():
                f=p/k
                f.write_text("#!/bin/sh\n"+body+"\n")
                f.chmod(0o700)
            env = {**os.environ, "PATH":str(p)+":"+os.environ["PATH"],"TEST_ROOT":str(p),
                   "GITHUB_SHA":SHA,"GITHUB_REPOSITORY":"angry-citizens-brigade/flock_congress",
                   "GITHUB_REF":"refs/heads/main","GITHUB_EVENT_NAME":"workflow_dispatch",
                   "CLOUDFLARE_ACCOUNT_ID":"0"*32,"CLOUDFLARE_API_TOKEN":"fixture-pages-token","TRANSFORM":"true" if transform else "false",
                   "FLOCK_ALLOW_PRODUCTION":"true" if promote else "false","FIRST":first,"SECOND":second}
            env.pop("FLOCK_GITHUB_TOKEN", None)
            if token:
                env["FLOCK_GITHUB_TOKEN"]="fixture-token"
            r = subprocess.run(["bash",str(DEPLOY),target],cwd=ROOT,env=env,capture_output=True,text=True)
            upload=p/"uploaded"
            return r, upload.read_text() if upload.exists() else None

    def test_private_main_uses_token_but_never_gives_it_to_uploader(self):
        r, upload=self.run_deploy()
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertIn("--branch staging",upload)

    def test_lookup_failure_blocks_upload(self):
        for first in ("fail","not-a-sha",MOVED):
            with self.subTest(first=first):
                r, upload=self.run_deploy(first=first)
                self.assertNotEqual(r.returncode,0)
                self.assertIsNone(upload)

    def test_branch_moving_between_checks_blocks_upload(self):
        r, upload=self.run_deploy(second=MOVED)
        self.assertNotEqual(r.returncode,0)
        self.assertIsNone(upload)
        self.assertIn("main moved",r.stderr)

    def test_missing_token_blocks_upload(self):
        r, upload=self.run_deploy(token=False)
        self.assertNotEqual(r.returncode,0)
        self.assertIsNone(upload)

    def test_failed_upload_transform_blocks_deployment(self):
        r, upload=self.run_deploy(transform=False)
        self.assertNotEqual(r.returncode,0)
        self.assertIsNone(upload)

    def test_promotion_is_explicit(self):
        r, upload=self.run_deploy(target="production")
        self.assertNotEqual(r.returncode,0)
        self.assertIsNone(upload)
        r, upload=self.run_deploy(target="production",promote=True)
        self.assertEqual(r.returncode,0,r.stderr)
        self.assertIn("--branch main",upload)
