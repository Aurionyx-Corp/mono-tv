# Mono TV — editorial content contract

This contract defines the content exchanged between a future editorial backend and the existing public Mono TV repository. It is documentation only: it does not create a live editor, database, login, or publishing API.

## Editorial record

A draft story should keep editorial workflow data separate from the public catalog:

```json
{
  "id": "mono-news-002",
  "type": "episode",
  "status": "draft",
  "title": "Заголовок выпуска",
  "description": "Краткое описание",
  "category": "Mono News",
  "authorId": "user_opaque_id",
  "currentRevisionId": "revision_opaque_id",
  "createdAt": "2026-12-12T12:00:00Z",
  "updatedAt": "2026-12-12T12:00:00Z"
}
```

- IDs are stable opaque identifiers; never use a Telegram username as an authorization identity.
- A revision is immutable. Editing creates a new revision and updates only the story's current revision pointer.
- Drafts and review notes stay private. They must never be written into the public GitHub Pages repository.
- The public release contains only material whose publication has been approved by a user with the required permission.

## Revision payload

A revision stores the complete content state needed to reproduce the publication:

```json
{
  "revisionId": "revision_opaque_id",
  "storyId": "mono-news-002",
  "revision": 1,
  "content": {
    "title": "Заголовок выпуска",
    "description": "Краткое описание",
    "category": "Mono News",
    "date": "2026-12-12",
    "poster": "./assets/posters/mono-news-002.webp",
    "src": "./shows/mono-news-002/index.html"
  },
  "narration": {
    "locale": "ru-RU",
    "segments": [
      {
        "id": "intro",
        "title": "Заставка",
        "characterId": "presenter",
        "voiceId": "lev",
        "text": "Утверждённый текст озвучки."
      }
    ]
  },
  "createdBy": "user_opaque_id",
  "createdAt": "2026-12-12T12:00:00Z"
}
```

The example is illustrative. A production backend must validate every field against a versioned schema and reject unknown or unsafe file paths.

## Publication export

The backend release worker should perform these steps as one controlled release operation:

1. Confirm the caller's server-verified identity and publication permission.
2. Confirm the selected revision is approved and has not changed since approval.
3. Validate all referenced episode files, posters, narration segments, voice assignments, and audio paths.
4. Generate `data/manifest.json` from approved public stories only.
5. Generate `data/knowledge.json` from the same approved release and its narration files.
6. Run the repository validation and Mono AI search regression tests.
7. Publish the complete release as one commit or atomic deployment; never expose a half-written catalog.
8. Record the release ID, revision IDs, actor, timestamp, commit SHA, and validation result in the audit log.

If validation fails, the public release remains unchanged and the draft returns to the editorial queue with a safe error summary.

## Media handling

- Uploads first go to private temporary storage, not the public repository.
- Validate file type from content, file size, image dimensions, and malware scanning result; do not trust filename extensions or browser MIME values alone.
- Generate random storage object names and keep the original filename only as display metadata.
- Public assets are copied into a release only after approval.
- Never allow arbitrary filesystem paths, script uploads as posters, or user-supplied HTML to be executed in the editorial dashboard.
- Retain a link between each public asset and the revision that approved it.

## Permission and audit invariants

- The Owner alone grants or revokes Owner-managed team roles and restores backups.
- A Developer may operate technical release tooling but cannot grant themselves editorial authority or restore data.
- Editors can create drafts and submit them; publishing is available only when explicitly delegated.
- Every state transition records actor, action, target, prior state, new state, timestamp, and request ID.
- Normal application roles cannot edit or delete audit events.
- A restore creates a new version and a new audit event; it does not erase later history.

## Public repository boundary

The current static application consumes only these public release artifacts:

- `data/manifest.json`
- `data/narration/<episode-id>.json`
- `data/voice-cast.json`
- `data/knowledge.json`
- `shows/<episode-id>/index.html` and approved public assets

Authentication data, role grants, drafts, private comments, access tokens, provider keys, backup archives, and audit records belong in protected backend storage, never in the public repository.
