# Acer Atlas AI Research Worker v1.0.1

## Purpose
Researches cultivar information from the configured source websites and returns a review proposal. It never writes to or publishes the cultivar database.

## Cloudflare Worker setup
- Runtime: Cloudflare Workers (ES modules)
- AI binding: `AI` (Cloudflare Workers AI)
- Secrets: `ATLAS_WORKER_KEY` (manager authentication) and `BRAVE_SEARCH_API_KEY` (Brave Search API key)
- Deploy entrypoint: `cloudflare/acer-atlas-ai-research-worker-v1.0.1.js`

No R2, D1, KV, or database write binding is used by this research-only version.

## Endpoints
- `GET /` — health/status
- `POST /research` — research one cultivar and return a field-by-field review proposal

Example request:
```json
{
  "name": "Mila",
  "mode": "selected",
  "sources": {
    "sources": [
      {
        "name": "Plantentuin Esveld",
        "url": "https://www.esveld.nl/",
        "active": true,
        "priority": 1
      },
      {
        "name": "MrMaple",
        "url": "https://mrmaple.com/",
        "active": true,
        "priority": 2
      }
    ]
  },
  "existing_record": {
    "id": "existing-record-id",
    "name": "Mila"
  }
}
```

The Worker inserts Esveld as the mandatory first source itself. The Datamanager's local source configuration must be included in the request; browser localStorage is not directly accessible to a Worker.

## Review statuses
- `confirmed`: evidence found on Esveld
- `check`: evidence found on another configured source
- `conflict`: source disagreement is reported separately in the conflicts list
- `not_found`: no verifiable field evidence

Each proposed field includes its value, source URL, and supporting quote. Quotes are checked against fetched page text before being returned.

## Safety and limitations
- Brave Search is queried with a `site:` restriction for each configured source domain. Only results on configured source domains are opened.
- The mandatory Esveld source has field-level priority.
- Other sources cannot replace an Esveld-supported value.
- Missing information remains empty.
- Height is only accepted when explicitly stated as a 10-year height.
- General width is returned as `width`, not relabeled as a 10-year width.
- The Worker searches Esveld first, then each active configured source in order. It uses three targeted Brave Search queries per source, opens matching pages, and extracts evidence from the actual page text. A direct URL is accepted only when its domain is configured. If no page is found, the response contains an explicit `not_found` result and diagnostics. The current research endpoint handles one cultivar per request. Batch orchestration, review UI, approval/edit/reject actions, and the database apply step are separate integration work and are not yet enabled.
- No automatic database changes or publishing occur.
