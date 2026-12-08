# FindAI API Reference

Base URL: `http://localhost:8000`

Interactive docs: `http://localhost:8000/docs`

## Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Service health check |

## Missing Persons

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/missing` | Register missing person (multipart: form fields + photo file) |
| GET | `/api/missing` | List missing persons (query: `status`, `skip`, `limit`) |
| GET | `/api/missing/{id}` | Get case detail |
| PUT | `/api/missing/{id}` | Update case fields |
| DELETE | `/api/missing/{id}` | Delete case |

## Found Persons

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/found` | Report found person (multipart: form fields + photo). Returns top 5 matches. |
| GET | `/api/found` | List found persons |
| GET | `/api/found/{id}` | Get found person + matches |

## Matches

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches` | List matches (query: `status`) |
| GET | `/api/matches/{id}` | Get match detail + verification logs |
| POST | `/api/matches/{id}/verify` | Verify match (`verified_by`, `notes`) |
| POST | `/api/matches/{id}/reject` | Reject match (`verified_by`, `notes`) |

## Cameras

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cameras` | List cameras |
| POST | `/api/cameras` | Create camera |
| GET | `/api/cameras/{id}` | Get camera detail |
| POST | `/api/cameras/{id}/start` | Start video processing |
| POST | `/api/cameras/{id}/stop` | Stop video processing |

## Alerts

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/alerts` | List alerts (query: `status`) |
| GET | `/api/alerts/{id}` | Get alert detail |
| POST | `/api/alerts/{id}/dismiss` | Dismiss alert |
| POST | `/api/alerts/{id}/verify` | Verify alert |
| POST | `/api/alerts/{id}/reject` | Reject alert |

## Dashboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/stats` | Aggregate statistics |

## AI

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai/case-summary` | Generate AI analysis (`case_id`, `request_type`) |

Request types: `summary`, `priority`, `checklist`, `explain`

## Notifications

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications` | List notifications (query: `unread_only`) |
| POST | `/api/notifications/{id}/read` | Mark notification read |
| POST | `/api/notifications/read-all` | Mark all read |
