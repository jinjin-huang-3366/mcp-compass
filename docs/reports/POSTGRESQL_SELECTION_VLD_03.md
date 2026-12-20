# PostgreSQL selection on the production deployment (VLD-03)

**Decision.** Keep the top result for review. Do not give it database access on the strength of its ranking. The Registry description claims write protection, but the search has no evidence that the server enforces it. Exclude the candidate advertising a write path. For a workload that must never write, require independently reviewed database permissions before proceeding.

[Production run 46757092436](https://github.com/jinjin-huang-3366/mcp-compass/actions/runs/46757092436) promoted and verified both projects on 2026-12-01 at [commit 190e92a9f45c811dd2fcf4f705b6cd2bc1b2fcd0](https://github.com/jinjin-huang-3366/mcp-compass/commit/190e92a9f45c811dd2fcf4f705b6cd2bc1b2fcd0). This was the latest recorded production deployment at observation time. The following checks used the public sites on 2026-12-20. All times are UTC.

## Live search and detail

1. At 16:33:38, [search in Chrome](https://mcp-compass-iota.vercel.app/?q=Find+a+read-only+PostgreSQL+MCP+server+that+cannot+write.) returned HTTP 200 from `POST https://mcp-compass-api.vercel.app/api/v1/mcp/search`. To repeat, use **Find MCP** with the requirement below and inspect the response in the browser network panel.

   ```json
   {"requirement":"Find a read-only PostgreSQL MCP server that cannot write.","page":1,"pageSize":10}
   ```

   The parsed intent required `postgres.read`, forbade `postgres.row.write` and set `access-mode EQUALS read-only`. Chrome showed 11 matches across two pages and 29 exclusions. These counts and ranks can change as the index and retrieval results change.

2. Inspect the first card and expand **Excluded candidates** (checked again at 16:35:15). Compare the API's `forbiddenCapabilityEvidence` for `postgres.row.write` with the visible text.

   | Candidate | API evidence | Chrome result |
   | --- | --- | --- |
   | `io.github.Eszetael/postgres-mcp-hardened` 0.1.9 | Rank 1, score 0.698, `SELF_DESCRIBED_READ_ONLY` | 70%, `UNKNOWN / NOT_VERIFIED`, Registry claims read-only |
   | `io.github.ergurjeetgrewal/multi-dbs-mcp` | Excluded, `SELF_DESCRIBED_WRITE_PATH` | `ADVERTISED_WRITE_PATH / NOT_VERIFIED`, forbidden write advertised and read-only constraint unsupported |

   Both returned `normalizedToolMetadata=UNAVAILABLE`, `observedToolsList=NOT_OBSERVED` and `permissionEnforcement=NOT_VERIFIED`. The second result establishes a metadata conflict. Its exclusion did not identify arbitrary SQL.

3. At 16:35:18, **View MCP details** opened the [first result](https://mcp-compass-iota.vercel.app/mcp/751b985d-1e64-40e6-920c-4575870f2a4a). A separate [detail GET](https://mcp-compass-api.vercel.app/api/v1/mcp/751b985d-1e64-40e6-920c-4575870f2a4a) returned HTTP 200 with `remoteConnectionState=NOT_CHECKED` and null check time and reason. Search and detail showed “Connection not checked”. Detail listed `DATABASE_URL` as needed for both packages. No credentials were supplied. All ten first-page results were unchecked, so this sample cannot establish any endpoint's availability.

## Controlled counterexamples

**Arbitrary SQL.** The [eligibility test](../../backend/src/test/java/dev/mcpcompass/search/CandidateEligibilityPolicyTest.java) `excludesSelfDescribedReadOnlyPostgresWithArbitrarySqlPath` supplies “Read-only PostgreSQL server with arbitrary SQL queries” and `postgres.execute_sql` for fictional `io.example/postgres-readonly`. With row inserts and schema writes forbidden, the policy excludes it for arbitrary SQL and reports `ADVERTISED_WRITE_PATH`. Neither the listing nor enforcement was observed. This fixture tests a risk that the live exclusion alone cannot demonstrate.

**Remote states.** The [loopback probe test](../../backend/src/test/java/dev/mcpcompass/remote/HttpRemoteConnectionProbeTest.java) sends only `initialize`. HTTP 401 and 403 yield `AUTH_REQUIRED`, distinct from `UNREACHABLE`. A valid MCP initialization response yields `REACHABLE`. That handshake says nothing about permission to use a tool.

At 16:36:03, a separate browser-only replay verified the deployed frontend's rendering. To reproduce with a local browser response override, retain the first two matches in a copy of the search response, label them as fixtures, and override the following fields. Reload the search with the override, then remove it. The timestamp is synthetic. No production record was modified or remote endpoint probed.

| `remoteConnectionState` | `remoteConnectionCheckedAt` | `remoteConnectionReason` | Displayed label alongside UTC time and reason |
| --- | --- | --- | --- |
| `AUTH_REQUIRED` | `2026-10-25T12:00:00Z` | HTTP 401 requires authorization | Authentication required |
| `REACHABLE` | `2026-10-25T12:00:00Z` | MCP initialize succeeded | MCP connection reached |

## Validation boundary and reproduction

Hosted validation is unavailable under [ADR 0011](../DECISIONS/0011-defer-hosted-validation-until-dedicated-worker-review.md). Search and detail do not expose a worker heartbeat. No existing job ID was available and no production job was submitted, so the current heartbeat remains unknown. The [worker fixture](../../backend/src/test/java/dev/mcpcompass/validation/ValidationWorkerAvailabilityTest.java) with no heartbeat returns `workerAvailability=UNAVAILABLE`, `status=QUEUED` and a null protocol result. Even a fresh heartbeat leaves a queued job unexecuted.

Run from the deployed revision with Java 21 and Node.js 22.

```sh
./mvnw -pl backend -Dtest=CandidateEligibilityPolicyTest,HttpRemoteConnectionProbeTest,ValidationWorkerAvailabilityTest,ValidationJobControllerTest test
cd web
npm ci
npm test -- SearchForm.test.tsx page.test.tsx
```

The four backend suites passed 22 tests with zero skipped. All six frontend tests passed across the search form, homepage and detail page.

This walkthrough issued no `tools/call`, executed no SQL and installed no candidate. Neither the score, the probe nor these fixtures certify safety. Actual database grants, runtime enforcement, authenticated behavior and future availability remain unknown.
