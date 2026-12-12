# Flock release procedure

GitHub is the source of record. The live board must correspond to an exact, publicly reachable commit in this repository. Development branches and pull requests can get ahead of the last verified release; verify what is actually live at `https://flock-congress.pages.dev/release.json` once the workflow is activated.

1. Push the reviewed source. If the push fails, inform the owner immediately with the failure, what remains local, and what will unblock it. Stop the release. A local upload is not a workaround.
2. Require the **Test and build** check on `main` before merging. That check runs on pushes and pull requests without any Cloudflare credentials. It runs the board browser tests and produces a static artifact that excludes Tutorial Studio.
3. Deliberately run **Flock CI and Pages release** from `main`. **verify** (default) checks the exact SHA with the job’s read-only GitHub token, builds the artifact, and does not contact Cloudflare. It works when the repo is private. **staging** also deploys and compares every staged file with the tested artifact. While the repo is private, use only access-controlled staging; an unlisted URL is not access control. Review staging on desktop and at phone width before any public release.
4. When the source is publicly reachable and promotion is approved, select **production** explicitly. The production job downloads the same artifact, verifies staging again, and compares the published files after promotion. Report the public source commit and verified live URL. If either check fails, stop and report it. Roll back only to a previously verified, source-backed release; never upload a local worktree.

## One-time owner setup

- In GitHub, configure a main-branch rule to require pull requests and **Test and build**, and create `staging` and `production` environments restricted to `main`. Set a required production reviewer. Limit approvals and Cloudflare write access to maintainers.
- Set the GitHub environment variable `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_API_TOKEN` for both environments. Scope the token to the ACB account and the Pages access required for deployment. Do not copy it into a commit, log, or message.
- Keep the existing Direct Upload Pages project. Deployments go through the GitHub workflow, not dashboard file uploads. The workflow checks the project's actual production branch before uploading, so a staging run can't silently use that branch.
- The deploy job uses its own short-lived GitHub token with contents read access. It does not persist checkout credentials or pass the GitHub token to the Cloudflare uploader. If `main` moves or cannot be authenticated, the deployment must stop.
