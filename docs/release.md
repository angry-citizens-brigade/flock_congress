# Flock release procedure

GitHub is the source of record. The live board must correspond to an exact, publicly reachable commit in this repository. Development branches and pull requests can get ahead of the last verified release; verify what is actually live at `https://flock-congress.pages.dev/release.json` once the workflow is activated.

## Verify the push account first

This preflight applies to assistant-run pushes for `angry-citizens-brigade/flock_congress` in GitHub Desktop. It does not change other repositories or the GitHub Actions deployment process.

1. Open the exact reviewed checkout in GitHub Desktop, then use **Repository → Repository Settings → Remote → Account**. Verify that this checkout is assigned to `angry-citizens-brigade`. A different, missing, or unverified account is a blocker: stop before any push. Do not sign out other accounts or change their credentials.
2. Verify that the checkout’s remote is `https://github.com/angry-citizens-brigade/flock_congress.git` and that its branch and commit match the tested changes. Independently check both the author and committer of the outgoing commits use the approved project identity and no-reply email. Publish or push that branch in GitHub Desktop. A browser session, the no-reply commit author, and successful reads of a public repository are not tests of write identity.
3. Read back the remote branch and match the exact commit SHA. A successful branch push is not a merge or a deployment.

Terminal can independently select a saved personal HTTPS credential, even when the browser is signed into the project account. Do not probe it with a push. If the verified Desktop path is unavailable, leave the reviewed commit local. Use a different publisher only after it has been separately authorized and its actual write identity and repository scope have been verified.

GitHub Desktop accounts are assigned [per repository](https://docs.github.com/en/desktop/installing-and-authenticating-to-github-desktop/using-multiple-accounts-in-github-desktop#changing-the-account-for-a-repository). Recheck a new checkout even if another checkout was already configured.

## Release steps

1. Push the reviewed source. If the push fails, inform the owner immediately with the failure, what remains local, and what will unblock it. Stop the release. A local upload is not a workaround.
2. Require the **Test and build** check on `main` before merging. That check runs on pushes and pull requests without any Cloudflare credentials. It runs the board browser tests and produces a static artifact that excludes Tutorial Studio.
3. Deliberately run **Flock CI and Pages release** from `main`. **verify** (default) checks the exact SHA with the job’s read-only GitHub token, builds the artifact, and does not contact Cloudflare. It works when the repo is private. **staging** also deploys and compares every staged file with the tested artifact. While the repo is private, use only access-controlled staging; an unlisted URL is not access control. Review staging on desktop and at phone width before any public release.
4. Before a forward production release, compare the deployed version with the candidate's `CHANGE.log`. The candidate must have a higher `v.a.b.c` and a `Released: YYYY-MM-DD` date in Eastern time. Verify the staged release-log button, panel, and public GitHub log agree and include only shipping changes. A staging-only run doesn't require a bump. If the prepared date changes, restage the corrected source before production.
5. When the source is publicly reachable and promotion is approved, select **production** explicitly. The production job downloads the same artifact, verifies staging again, and compares the published files after promotion. Report the public source commit and verified live URL. If either check fails, stop and report it. Roll back only to a previously verified, source-backed release; never upload a local worktree.

## Web Analytics markup and exact release identity

The canonical tested Flock artifact includes one official Cloudflare Web Analytics beacon in each of the five public content HTML documents. The existing Pages analytics configuration remains enabled with the same public site identifier (not a secret API key). [Cloudflare documents](https://developers.cloudflare.com/pages/how-to/web-analytics/) that Pages inserts the beacon at deployment; staging run #705 demonstrated that insertion is the exact 214-byte snippet before `</body>` on every previously shipped HTML document. Staging run #720 proved Pages does not inject the 214-byte beacon into a genuine HTTP 404 response: its canonical 404 differed solely by the absent script. The custom 404 is therefore deliberately beacon-free, and the guard requires HTTP 404 plus the exact unmodified content hash. No other hosted response is normalized. The deploy job creates a separate temporary upload input: it removes precisely that single known snippet from each HTML document and proves that reinserting it reproduces all canonical hashes. All other files and `release.json` are unchanged. The canonical `dist` remains untouched; every hosted file is still compared byte-for-byte against it on staging and production. If Pages omits, changes, or duplicates the beacon, or changes any other byte, stop. Never strip or normalize a hosted response in the release verifier.

## QA traffic and public analytics

Run full interaction QA on staging or an isolated local server. Every automated Chromium launch in the regression suite uses a fresh disposable profile plus `scripts.qa_browser_flags.analytics_browser_flags()`, which blocks the Web Analytics client and collection host by default. A production browser smoke check must use the same flags and a fresh profile; the existing hosted byte verifier uses curl and does not execute the beacon. Only a deliberate analytics validation may call `analytics_browser_flags(allow_analytics=True)`; do not do so for general QA. The public site beacon remains unchanged for real content-page visitors.

## One-time owner setup

- In GitHub, configure a main-branch rule to require pull requests and **Test and build**, and create `staging` and `production` environments restricted to `main`. Set a required production reviewer. Limit approvals and Cloudflare write access to maintainers.
- Set the GitHub environment variable `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_API_TOKEN` for both environments. Scope the token to the ACB account and the Pages access required for deployment. Do not copy it into a commit, log, or message.
- Keep the existing Direct Upload Pages project. Deployments go through the GitHub workflow, not dashboard file uploads. The workflow checks the project's actual production branch before uploading, so a staging run can't silently use that branch.
- The deploy job uses its own short-lived GitHub token with contents read access. It does not persist checkout credentials or pass the GitHub token to the Cloudflare uploader. If `main` moves or cannot be authenticated, the deployment must stop.
