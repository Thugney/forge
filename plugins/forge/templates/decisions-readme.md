# Decision records

One short file per decision that shapes the system or is hard to undo. Agents read these before planning, so old mistakes are not repeated.

- File name: `NNNN-short-title.md`, numbered in order. Copy `0000-template.md`.
- The first line under the title is **in plain words**, for the owner.
- An accepted record is never edited. A new record replaces it (`Supersedes: NNNN`), and the old one is marked `Superseded by NNNN`.
- Status `Recorded` means "this is how the project already was when we wrote it down". It is a fact, not a recommendation.
- Small choices that are easy to undo need no record.

Background: [Michael Nygard, Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [AWS: ADR process](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html), [Microsoft: architecture decision record](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record).
