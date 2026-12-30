# Comparison-only legislative snapshots

This separate Flock Congress branch retains immutable comparison commits containing the exact archived document at `text.txt`. It is not a legislative history or a software release. Each snapshot's Git author is a documented actor marked [mirror], not a claim that the actor used Git or wrote every line. The Git Congress Importer is the technical committer.

[Comparison manifest](comparison-manifest.json): 31 board records point to 27 exact document blobs; each entry identifies the original archive commit, path, source, named actor, and comparison commit.

The comparison UI uses GitHub's direct two-dot web view. Its downloadable .diff endpoint may instead use a merge-base comparison, so the displayed direct comparison is the intended result. Follow the source and original Blame links in each snapshot commit for legislative provenance. The original Git Congress repository is unchanged.

For a future verified source edition, retain existing comparison commits and append a snapshot to this branch's reachable history only after matching its exact blob and actor against the original archive. Do not merge this data branch into Flock main.
