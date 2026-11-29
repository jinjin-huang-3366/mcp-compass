export type SearchMatch = {
  id: string;
  registryName: string;
  title: string | null;
  description: string | null;
  version: string | null;
  status: string | null;
  repositoryUrl: string | null;
  remoteConnectionState: RemoteConnectionState;
  remoteConnectionCheckedAt: string | null;
  remoteConnectionReason: string | null;
  setupReadiness?: SetupReadiness;
  score: number;
  qualityScore: number;
  capabilityCoverage: number | null;
  matchedCapabilities: string[];
  missingCapabilities: string[];
  forbiddenCapabilityEvidence: ForbiddenCapabilityEvidence[];
  rankingExplanation: RankingExplanation;
  reasons: string[];
};

export type RankingExplanation = {
  contributions: RankingFeatureContribution[];
  preAdjustmentScore: number;
  statusMultiplier: number;
};

export type RankingFeatureContribution = {
  feature: "capabilityCoverage" | "retrievalRelevance" | "quality";
  featureScore: number;
  weight: number;
  contribution: number;
};

export type SearchResponse = {
  requirement: string;
  keywords: string[];
  parsedIntent: ParsedIntent;
  strongMatch: boolean;
  confidenceThreshold: number;
  abstentionReasons: string[];
  page: number;
  pageSize: number;
  totalMatches: number;
  totalPages: number;
  totalExcluded: number;
  exclusions: SearchExclusion[];
  matches: SearchMatch[];
};

export type ParsedIntent = {
  domain: string;
  service: string;
  requiredCapabilities: string[];
  forbiddenCapabilities: string[];
  constraints: RequirementConstraint[];
};

export type RequirementConstraint = {
  name: string;
  operator: "EQUALS" | "NOT_EQUALS" | "CONTAINS" | "AT_LEAST" | "AT_MOST";
  value: string;
};

export type SearchExclusion = {
  id: string;
  registryName: string;
  title: string | null;
  reasons: string[];
  forbiddenCapabilityEvidence: ForbiddenCapabilityEvidence[];
};

export type ForbiddenCapabilityEvidence = {
  capability: string;
  status: "UNKNOWN" | "ADVERTISED_WRITE_PATH" | "SCHEMA_INFERRED_RISK";
  registryDeclaration: "NO_RELEVANT_DECLARATION" | "SELF_DESCRIBED_READ_ONLY" | "SELF_DESCRIBED_WRITE_PATH";
  normalizedToolMetadata: "UNAVAILABLE" | "SELF_DESCRIBED_NO_WRITE_PATH" | "SELF_DESCRIBED_WRITE_PATH";
  observedToolsList: "NOT_OBSERVED";
  permissionEnforcement: "NOT_VERIFIED";
  staticToolSchema?: {
    revision: string | null;
    inspectorVersion: string;
    partial: boolean;
    schemas: {
      tool: string;
      source: string;
      sha256: string | null;
      uncertainty: "INFERRED" | "NO_SIGNAL" | "INCOMPLETE" | "UNAVAILABLE";
      signals: ("ARBITRARY_SQL" | "ARBITRARY_COMMAND" | "CALLER_CONTROLLED_APPROVAL")[];
    }[];
  } | null;
};

export type McpServerDetail = {
  id: string;
  registryName: string;
  title: string | null;
  description: string | null;
  version: string | null;
  status: string | null;
  repositoryUrl: string | null;
  remoteConnectionState: RemoteConnectionState;
  remoteConnectionCheckedAt: string | null;
  remoteConnectionReason: string | null;
  setupReadiness?: SetupReadiness;
  firstSeenAt: string;
  lastSeenAt: string;
};

export type RemoteConnectionState =
  | "REACHABLE" | "AUTH_REQUIRED" | "PROTOCOL_MISMATCH" | "UNREACHABLE" | "NOT_CHECKED";

export type SetupReadiness = {
  options: SetupOption[];
};

export type SetupOption = {
  source: "REMOTE" | "PACKAGE";
  position: number;
  transport: "STREAMABLE_HTTP" | "SSE" | "STDIO" | "UNKNOWN";
  authentication: "UNKNOWN" | "DECLARED_REQUIRED" | "REQUIRED" | "OAUTH_ADVERTISED"
    | "INITIALIZED_WITHOUT_AUTH" | "DECLARATION_MISMATCH";
  protocol: "UNKNOWN" | "UNVERIFIED" | "UNSUPPORTED_BY_CHECK" | "INITIALIZE_SUCCEEDED" | "MISMATCH";
  missingInputs: {
    kind: "HEADER" | "TEMPLATE_VARIABLE" | "ENVIRONMENT_VARIABLE" | "RUNTIME_ARGUMENT" | "PACKAGE_ARGUMENT"
      | "AUTHORIZATION" | "OAUTH_AUTHORIZATION";
    name: string | null;
  }[];
};

export type McpToolContract = {
  contractVersion: string;
  status: "PROPOSED" | "APPROVED";
  source: {
    type: "FILE" | "URL";
    location: string;
    openApiVersion: string;
    title: string;
    apiVersion: string;
  };
  tools: McpTool[];
};

export type McpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  sourceOperation: {
    method: string;
    path: string;
    operationId: string | null;
  };
  authenticationRequirements: string[];
  risk: "READ_ONLY" | "MUTATING" | "DESTRUCTIVE";
};

export type McpToolReview = {
  toolIndex: number;
  selected: boolean;
  name: string;
  description: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export type SelectionEvent =
  | "SEARCH_SUBMITTED"
  | "SEARCH_WITH_MATCHES"
  | "SEARCH_WITHOUT_MATCHES"
  | "SEARCH_FAILED"
  | "DETAIL_OPENED"
  | "SOURCE_OPENED"
  | "CHOICE_CHANGED"
  | "CHOICE_UNCHANGED"
  | "CHOICE_PENDING";

export async function recordSelectionEvent(event: SelectionEvent): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/selection/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      keepalive: true,
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function searchMcps(
  requirement: string,
  page = 1,
  pageSize = 10,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const response = await fetch(`${API_BASE}/api/v1/mcp/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requirement, page, pageSize }),
    signal,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Search API returned ${response.status}${body ? `: ${body}` : ""}`);
  }

  return response.json() as Promise<SearchResponse>;
}

export async function getMcpDetail(id: string): Promise<McpServerDetail | null> {
  const response = await fetch(`${API_BASE}/api/v1/mcp/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`MCP detail API returned ${response.status}`);
  }

  return response.json() as Promise<McpServerDetail>;
}

export async function proposeOpenApiContract(file: File): Promise<McpToolContract> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${API_BASE}/api/v1/generation/contracts/openapi`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Contract proposal returned ${response.status}${body ? `: ${body}` : ""}`);
  }
  return response.json() as Promise<McpToolContract>;
}

export async function approveMcpToolContract(
  contract: McpToolContract,
  tools: McpToolReview[],
): Promise<McpToolContract> {
  const response = await fetch(`${API_BASE}/api/v1/generation/contracts/review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contract, tools }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Contract review returned ${response.status}${body ? `: ${body}` : ""}`);
  }
  return response.json() as Promise<McpToolContract>;
}

export async function exportTypeScriptMcpProject(
  contract: McpToolContract,
): Promise<{ archive: Blob; fileName: string }> {
  const response = await fetch(`${API_BASE}/api/v1/generation/projects/typescript/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contract),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Project export returned ${response.status}${body ? `: ${body}` : ""}`);
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const fileName = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? "generated-mcp-server.zip";
  return { archive: await response.blob(), fileName };
}
