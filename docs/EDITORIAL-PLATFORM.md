# Mono TV — editorial platform foundation

## Purpose

This document defines the backend-independent foundation for the future Mono TV editorial workspace. It is a design specification, not a claim that a backend or dashboard is deployed.

## Roles and authority

| Capability | Owner | Developer | Editor / correspondent |
|---|---:|---:|---:|
| Manage editors and grants | Yes | No | No |
| Create and edit draft stories | Yes | Yes, for testing | Yes |
| Submit a story for approval | Yes | Yes | Yes |
| Publish / unpublish | Yes | Only when explicitly delegated | Only when explicitly delegated |
| Manage platform settings | Yes | Technical settings only, logged | No |
| View audit history | Yes | Yes | Own activity only |
| Create backups | Yes | Automated / technical | No |
| Restore a backup | Owner only | No | No |
| Delete publication history | No hard deletion | No hard deletion | No |

The Owner is the sole authority for team membership and backup restoration. Developer access must never silently outrank the Owner. Every privileged action is recorded.

## Editorial lifecycle

1. Correspondent creates a draft and attaches text, images, credits, and source notes.
2. The draft is saved as a new revision.
3. The draft is submitted for review.
4. An authorized publisher approves and publishes it.
5. The public Mono TV catalog and Mono AI knowledge archive are regenerated from approved, published material.
6. Any later edit creates a new revision; the previous published revision remains recoverable.

Suggested statuses: `draft`, `in_review`, `changes_requested`, `approved`, `published`, `archived`.

## Core data model

- `users`: stable user ID, display name, authentication subject, disabled flag.
- `role_grants`: user ID, role, granted by, created at, optional expiry.
- `stories`: stable content ID, type, current revision ID, workflow status.
- `story_revisions`: immutable revision ID, story ID, content JSON, author, created at.
- `publications`: story/revision ID, publication state, published by, published at.
- `audit_events`: actor, action, target, timestamp, request ID, safe metadata.
- `backup_records`: backup ID, storage location, checksum, created at, retention class, creator.

The public GitHub Pages catalog remains a read-only delivery layer. It must not contain private drafts, editor credentials, access tokens, or unpublished materials.

## Security requirements

- Authenticate Telegram users using verified Telegram Web App init data on the server; never trust a client-supplied username or role.
- Check permissions on every backend request, not only by hiding buttons in the interface.
- Keep provider keys and signing secrets in backend environment secrets, never in HTML, JSON committed to the public repository, or browser storage.
- Use short-lived sessions, CSRF/origin protections where applicable, rate limits, input validation, and safe upload constraints.
- Keep audit records append-only to normal application roles.
- Do not allow the Developer or Editor role to restore backups or change Owner grants.

## Backup and recovery policy

- Create a snapshot before every significant publication, role, settings, or restore operation.
- Daily backup retention target: 30 days.
- Important publication revision retention target: 90 days or longer when legally/editorially required.
- Store backups separately from the primary database and verify checksums.
- A restore first snapshots the current state, then restores into a new version. Never erase the audit trail or historical revisions.
- Only the Owner can initiate a restore; the operation requires a clear confirmation step and is recorded.

## Proposed backend API boundary

- `GET /api/session` — current verified identity and effective permissions.
- `GET /api/editorial/stories` — drafts and stories visible to the caller.
- `POST /api/editorial/stories` — create a draft.
- `POST /api/editorial/stories/:id/revisions` — create a new immutable revision.
- `POST /api/editorial/stories/:id/submit` — submit for review.
- `POST /api/editorial/stories/:id/publish` — publish if permission allows.
- `GET /api/audit` — permission-filtered audit history.
- `POST /api/backups` — create a backup where allowed.
- `POST /api/backups/:id/restore` — Owner-only restore.

These routes are a proposed contract. They are not live until a backend, database, and authentication layer are deployed.

## Integration with Mono TV

The editorial backend should export only approved public releases into the existing repository format:

- `data/manifest.json` — public catalog.
- `data/narration/<episode-id>.json` — approved narration and character voice assignments.
- `data/knowledge.json` — generated search index for Mono AI.
- `shows/<episode-id>/index.html` — public episode experience.

A release pipeline should validate the exported catalog before deployment. The current GitHub Actions validation is the first lightweight safeguard for this public layer.
