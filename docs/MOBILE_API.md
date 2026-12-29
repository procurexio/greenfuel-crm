# Mobile app and its API

The app for employees lives in its own repository, `greenfuel-crm-mobile`. This document describes the part in this project: `/api/v1`, push, app versions and installation links. Everything is additive. The web pages work as before.

## State

Built and tested on an isolated PostgreSQL 16 database, new and upgraded from 0024 with data. Needs migrations `0025_mobile_app` and `0026_onboarding`, not yet applied to greenfuel_test or greenfuel_dev. Push and app emails are off. Nothing is deployed.

## How it works

- `src/app/api/v1/**/route.ts` are thin. `src/lib/server/api.ts` reads the bearer token, limits, checks the key and shapes answers and errors.
- `src/features/mobile` turns the results of the existing services into the types of `contract.ts`. It holds no rules.
- Every command goes to the same service as the web form. The service checks session, role, plant and version.
- The token is an ordinary session of 8 hours. Signing out, deactivating and changing a password end it at once.
- Browsers cannot use it with a cookie: only the `Authorization` header counts, so there is nothing to forge from another site. There are no CORS headers.

## Endpoints

| Endpoint | Purpose |
|---|---|
| POST /auth/login, /auth/code, /auth/forgot | Sign-in, code of the administrator and developers, password link |
| GET, DELETE /auth/session | Who am I and what may I open. Sign out |
| GET /account, POST /account/password, /account/sessions | Own account |
| POST /account/welcome | The person confirmed the welcome. GET /home then no longer sends it |
| POST /devices | Phone for push messages |
| GET /home, /calendar, /search, /notifications, /notifications/{id} | Work list, visits, search, bell |
| POST /notifications | Mark as read |
| GET /cases/{desk}/{id} | One case with facts, history and next steps |
| POST /cases/{desk}/{id}/notes, /photos, GET /photos/{id} | Notes and photos |
| GET /papers/{kind}/{id} | Job sheet, GRN or challan as a complete page for the print window. Same view and access as /print |
| GET /my-complaints, POST /visits | Engineer |
| GET, POST /complaints, GET /complaints/options, /complaints/lookup, GET /pending | Plant Admin |
| GET, POST /rtp, /plant-receipts, /repairs, POST /dispatch | Plant repair, returns, repairs, dispatch |
| GET, POST /directory/{kind}, GET /directory/{kind}/{id} | Customers, dealers, units, models, plants, zones, states, employees |
| POST /employee-links, /dealer-portal | Password and app links, dealer QR codes |
| GET /overview, /reports, /reports/export, /activity | Numbers, lists, Excel, audit |
| GET, POST /mail, POST /push | Events by email and push |
| GET, POST /releases, GET /update | App versions, update check of a phone |
| GET /install?token=, /install/android?token= | Web page and file behind a personal link. No session |

## Commands

Every POST after sign-in needs `Authorization: Bearer`. The app also sends `Idempotency-Key: <uuid>` with every form. Without a key the command still runs, but a repeated request would run again. Photos and the password change are sent without one.

The answer is stored in `api_receipt` in the same transaction as the change. The same key with the same body returns the first answer with `replayed: true`. The same key with another body answers `KEY_REUSED`. Receipts contain the identifier of the record only. They can be deleted after 30 days. No job does this yet.

## Errors

`{ "error": { "code", "message", "fields"? } }`

| Status | Code | Meaning |
|---|---|---|
| 401 | UNAUTHENTICATED | No valid session |
| 403 | FORBIDDEN | The role or the state of the case does not allow it |
| 404 | NOT_FOUND | It does not exist or is not visible to this person. Both look the same |
| 409 | STALE, RULE, DUPLICATE, KEY_REUSED | Changed meanwhile, a business rule, already in use, key used twice |
| 413 | TOO_LARGE | Photo or export |
| 422 | VALIDATION | `fields` names them |
| 429 | RATE_LIMITED | 90 commands a minute per session, plus the limits of the web |
| 500 | INTERNAL | Recorded for developers |

## Compatibility

Phones update late, so v1 only grows: new optional fields, new endpoints, new actions. Never rename or remove a field, change its meaning or make an optional input required. `contract.ts` is copied into the app with `npm run contract` there. A breaking change needs `/api/v2` next to v1 until no phone uses v1, or a raised oldest build with approval.

## Push

`notice` stays the one list of who is told what. `scripts/push.mts worker` creates one `push_delivery` per new unread notice and phone when `push_policy` allows the event. Before sending it checks the person, the case, the session and the phone again. Five attempts, leases and backoff are as for email. Receipts of Expo are read later, and dead tokens are ended. `src/features/push/provider.ts` is the only file that knows the provider.

| Setting | Meaning |
|---|---|
| PUSH_NOTIFICATIONS_ENABLED | Main switch, default false |
| PUSH_TEST_LOGIN | Outside production the only person who can receive anything |
| EXPO_ACCESS_TOKEN | Secret. Needed when push security is on in Expo |
| CONFIRM_PUSH_WORKER=approved | Production worker only |
| APP_INVITES_ENABLED | Emails with the installation link, default false |

`npm run push:test -- <event>` or `-- all` sends samples with the made-up number GF-TEST to the test person.

## App versions

An Android build is an APK in `<CRM_STORAGE_DIR>/releases`. An iOS build is an https link. Only the Application Administrator adds, publishes or withdraws one, in the app or on the web under Mobile app. Links are personal: 7 days for an invitation, minutes for an update. Only a digest is stored. The download has no public address.

## Before a rollout

1. Approve migrations 0025 and 0026: greenfuel_test, then greenfuel_dev, then production with a backup.
2. Take over the changed line of `greenfuel.nginx.conf.example`: `/install` and `/api/v1/auth` count as public writes. `/api/v1` needs the same body limits as the pages.
3. Approve events and emails separately.
