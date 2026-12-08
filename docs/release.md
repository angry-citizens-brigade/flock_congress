# Flock release procedure

GitHub is the source of record. The live board must correspond to an exact, publicly reachable commit in this repository. Development branches and pull requests can get ahead of the last verified release; verify what is actually live at `https://flock-congress.pages.dev/release.json` once the workflow is activated.

1. Push the reviewed source. If the push fails, inform the owner immediately with the failure, what remains local, and what will unblock it. Stop the release. A local upload is not a workaround.
2. Require the **Test and build** check on `main` before merging. That check runs on pushes and pull requests without any Cloudflare credentials. It runs the board browser tests and produces a static artifact that excludes Tutorial Studio.
3. After the source is on public `main`, deliberately run **Flock CI and Pages release** from `main`. It rebuilds and checks that exact SHA on GitHub and uploads one artifact. Staging deploys and verifies every file against it. Review staging on desktop and at phone width before approving the production environment.
4. The production job downloads the same artifact, verifies staging again, and compares the published files after promotion. Report the public source commit and verified live URL. If either check fails, stop and report it. Roll back only to a previously verified, source-backed release; never upload a local worktree.

## One-time owner setup

- In GitHub, configure a main-branch rule to require pull requests and **Test and build**, and create `staging` and `production` environments restricted to `main`. Set a required production reviewer. Limit approvals and Cloudflare write access to maintainers.
- Set the GitHub environment variable `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_API_TOKEN` for both environments. Scope the token to the ACB account and the Pages access required for deployment. Do not copy it into a commit, log, or message.
- Keep the existing Direct Upload Pages project. Deployments go through the GitHub workflow, not dashboard file uploads. The workflow checks the project's actual production branch before uploading, so a staging run can't silently use that branch.
- The current dashboard-deployed site predates this workflow and does not yet have a verified release manifest. Bring the matching reviewed source through CI and staging for the first promotion; don't claim the existing site has provenance until that succeeds.
