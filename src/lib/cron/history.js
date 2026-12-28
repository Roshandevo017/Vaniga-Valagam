import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";

const M_INSERT_RUN = `
  mutation InsertCronJobRun(
    $jobKey: String!
    $category: String!
    $status: String!
    $triggeredBy: String!
    $dryRun: Boolean!
    $startedAt: Timestamp!
    $metadataJson: String
  ) {
    cronJobRun_insert(
      data: {
        jobKey: $jobKey
        category: $category
        status: $status
        triggeredBy: $triggeredBy
        dryRun: $dryRun
        startedAt: $startedAt
        metadataJson: $metadataJson
      }
    )
  }
`;

const M_UPDATE_RUN = `
  mutation UpdateCronJobRun(
    $id: UUID!
    $status: String!
    $finishedAt: Timestamp!
    $durationMs: Int!
    $processedCount: Int!
    $succeededCount: Int!
    $failedCount: Int!
    $skippedCount: Int!
    $metadataJson: String
    $errorMessage: String
  ) {
    cronJobRun_update(
      key: { id: $id }
      data: {
        status: $status
        finishedAt: $finishedAt
        durationMs: $durationMs
        processedCount: $processedCount
        succeededCount: $succeededCount
        failedCount: $failedCount
        skippedCount: $skippedCount
        metadataJson: $metadataJson
        errorMessage: $errorMessage
      }
    )
  }
`;

const Q_LIST_RUNS = `
  query ListCronJobRuns($jobKey: String!, $limit: Int!) {
    cronJobRuns(
      where: { jobKey: { eq: $jobKey } }
      orderBy: [{ startedAt: DESC }]
      limit: $limit
    ) {
      id
      jobKey
      category
      status
      triggeredBy
      dryRun
      startedAt
      finishedAt
      durationMs
      processedCount
      succeededCount
      failedCount
      skippedCount
      metadataJson
      errorMessage
    }
  }
`;

export async function createJobRun(
  { jobKey, category, status = "RUNNING", triggeredBy, dryRun = false, startedAt, metadata = null },
  { graphql = executeAdminGraphql } = {}
) {
  const res = await graphql(M_INSERT_RUN, {
    jobKey,
    category,
    status,
    triggeredBy,
    dryRun: Boolean(dryRun),
    startedAt: startedAt || new Date().toISOString(),
    metadataJson: metadata ? JSON.stringify(metadata) : null,
  });
  return res?.cronJobRun_insert?.id || null;
}

export async function finalizeJobRun(
  runId,
  {
    status,
    finishedAt,
    durationMs,
    processedCount = 0,
    succeededCount = 0,
    failedCount = 0,
    skippedCount = 0,
    metadata = null,
    errorMessage = null,
  },
  { graphql = executeAdminGraphql } = {}
) {
  if (!runId) return;
  await graphql(M_UPDATE_RUN, {
    id: runId,
    status,
    finishedAt: finishedAt || new Date().toISOString(),
    durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
    processedCount: Number(processedCount) || 0,
    succeededCount: Number(succeededCount) || 0,
    failedCount: Number(failedCount) || 0,
    skippedCount: Number(skippedCount) || 0,
    metadataJson: metadata ? JSON.stringify(metadata) : null,
    errorMessage: errorMessage ? String(errorMessage).slice(0, 2000) : null,
  });
}

export async function listJobRuns(
  jobKey,
  { limit = 20, graphql = executeAdminGraphql } = {}
) {
  const data = await graphql(Q_LIST_RUNS, { jobKey, limit: Math.min(100, Math.max(1, limit)) });
  return data?.cronJobRuns || [];
}
