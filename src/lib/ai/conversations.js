import { isValidUuid } from "@/lib/branch/service";
import { executeAdminGraphql } from "@/lib/firebase/dataconnectAdmin";
import { redactSecretsFromText } from "./redact.js";

export const VALID_ASSISTANT_TYPES = ["SUPER_ADMIN", "BUSINESS", "CUSTOMER"];
export const MAX_TITLE_CHARS = 140;
export const MAX_STORED_MESSAGE_CHARS = 4000;
export const DEFAULT_LIST_LIMIT = 20;
export const MAX_LIST_LIMIT = 50;
export const DEFAULT_MESSAGE_LIMIT = 30;
export const MAX_MESSAGE_LIMIT = 50;

function sanitizeTitle(raw, fallback = "New conversation") {
  const clean = redactSecretsFromText(String(raw || "").replace(/\s+/g, " ").trim()).slice(0, MAX_TITLE_CHARS);
  return clean || fallback;
}

function sanitizeStoredContent(raw) {
  return redactSecretsFromText(String(raw || "").replace(/\u0000/g, "").trim()).slice(0, MAX_STORED_MESSAGE_CHARS);
}

function assertOwnershipMatch(row, { ownerUserId, assistantType, businessId = null, storefrontSlug = null }) {
  if (!row || row.isDeleted) {
    return false;
  }
  if (row.ownerUserId !== ownerUserId) {
    return false;
  }
  if (row.assistantType !== assistantType) {
    return false;
  }
  if (assistantType === "BUSINESS") {
    if (!businessId || row.businessId !== businessId) {
      return false;
    }
  }
  if (assistantType === "SUPER_ADMIN") {
    if (row.businessId !== null && row.businessId !== undefined) {
      return false;
    }
  }
  if (assistantType === "CUSTOMER" && storefrontSlug) {
    if (row.storefrontSlug !== storefrontSlug) {
      return false;
    }
  }
  return true;
}

function formatConversationMeta(row) {
  return {
    id: row.id,
    assistantType: row.assistantType,
    title: row.title,
    storefrontSlug: row.storefrontSlug || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Creates a new ownership-scoped AI conversation.
 * Always called with server-verified identity and tenant context.
 */
export async function createConversation({
  ownerUserId,
  assistantType,
  businessId = null,
  customerId = null,
  storefrontSlug = null,
  title = "New conversation",
}) {
  if (!isValidUuid(ownerUserId)) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Valid authenticated owner required." };
  }
  if (!VALID_ASSISTANT_TYPES.includes(assistantType)) {
    return { ok: false, status: 422, code: "INVALID_ASSISTANT_TYPE", message: "Unsupported assistant type." };
  }
  if (assistantType === "BUSINESS" && !isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const cleanTitle = sanitizeTitle(title);
  const safeBusinessId = assistantType === "BUSINESS" ? businessId : isValidUuid(businessId) ? businessId : null;
  const safeCustomerId = assistantType === "CUSTOMER" && isValidUuid(customerId) ? customerId : null;
  const safeSlug = assistantType === "CUSTOMER" && storefrontSlug ? String(storefrontSlug).trim().slice(0, 140) : null;

  const data = await executeAdminGraphql(
    `mutation CreateAiConversation(
      $ownerUserId: UUID!
      $assistantType: String!
      $businessId: UUID
      $customerId: UUID
      $storefrontSlug: String
      $title: String!
    ) {
      aiConversation_insert(data: {
        ownerUserId: $ownerUserId
        assistantType: $assistantType
        businessId: $businessId
        customerId: $customerId
        storefrontSlug: $storefrontSlug
        title: $title
        isDeleted: false
      })
    }`,
    {
      ownerUserId,
      assistantType,
      businessId: safeBusinessId,
      customerId: safeCustomerId,
      storefrontSlug: safeSlug,
      title: cleanTitle,
    }
  );

  const id = data?.aiConversation_insert?.id;
  if (!id) {
    return { ok: false, status: 500, code: "CONVERSATION_CREATE_FAILED", message: "Unable to create conversation." };
  }

  return {
    ok: true,
    conversation: {
      id,
      ownerUserId,
      assistantType,
      businessId: safeBusinessId,
      customerId: safeCustomerId,
      storefrontSlug: safeSlug,
      title: cleanTitle,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Lists ONLY the authenticated user's own non-deleted conversations for the active assistant scope.
 * Never returns another user's or another tenant's conversations (including for Super Admin).
 */
export async function listConversations({
  ownerUserId,
  assistantType,
  businessId = null,
  storefrontSlug = null,
  limit = DEFAULT_LIST_LIMIT,
  offset = 0,
}) {
  if (!isValidUuid(ownerUserId) || !VALID_ASSISTANT_TYPES.includes(assistantType)) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  if (assistantType === "BUSINESS" && !isValidUuid(businessId)) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Active business context required." };
  }

  const safeLimit = Math.max(1, Math.min(MAX_LIST_LIMIT, Number(limit) || DEFAULT_LIST_LIMIT));
  const safeOffset = Math.max(0, Number(offset) || 0);

  const data = await executeAdminGraphql(
    `query ListAiConversations($ownerUserId: UUID!, $assistantType: String!, $limit: Int!, $offset: Int!) {
      aiConversations(
        where: {
          _and: [
            { ownerUserId: { eq: $ownerUserId } }
            { assistantType: { eq: $assistantType } }
            { isDeleted: { eq: false } }
          ]
        }
        orderBy: [{ updatedAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        id ownerUserId assistantType businessId storefrontSlug title isDeleted createdAt updatedAt
      }
    }`,
    { ownerUserId, assistantType, limit: safeLimit, offset: safeOffset }
  );

  const filtered = (data?.aiConversations || [])
    .filter((row) => assertOwnershipMatch(row, { ownerUserId, assistantType, businessId, storefrontSlug }))
    .map(formatConversationMeta);

  return {
    ok: true,
    conversations: filtered,
    pagination: {
      limit: safeLimit,
      offset: safeOffset,
      returned: filtered.length,
    },
  };
}

/**
 * Fetches a single conversation and its bounded chronological messages strictly after verifying ownership.
 */
export async function getConversation({
  conversationId,
  ownerUserId,
  assistantType,
  businessId = null,
  storefrontSlug = null,
  messageLimit = DEFAULT_MESSAGE_LIMIT,
}) {
  if (!isValidUuid(ownerUserId) || !VALID_ASSISTANT_TYPES.includes(assistantType)) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  if (!isValidUuid(conversationId)) {
    return { ok: false, status: 422, code: "INVALID_CONVERSATION_ID", message: "Invalid conversation ID." };
  }

  const data = await executeAdminGraphql(
    `query GetAiConversation($id: UUID!) {
      aiConversation(id: $id) {
        id ownerUserId assistantType businessId customerId storefrontSlug title isDeleted createdAt updatedAt
      }
    }`,
    { id: conversationId }
  );

  const row = data?.aiConversation;
  if (!assertOwnershipMatch(row, { ownerUserId, assistantType, businessId, storefrontSlug })) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Conversation not found." };
  }

  const safeLimit = Math.max(1, Math.min(MAX_MESSAGE_LIMIT, Number(messageLimit) || DEFAULT_MESSAGE_LIMIT));
  const msgData = await executeAdminGraphql(
    `query ListAiMessages($conversationId: UUID!, $limit: Int!) {
      aiMessages(
        where: { conversationId: { eq: $conversationId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
      ) {
        id role content model createdAt
      }
    }`,
    { conversationId, limit: safeLimit }
  );

  const messages = (msgData?.aiMessages || []).slice().reverse().map((m) => ({
    id: m.id,
    role: m.role,
    content: redactSecretsFromText(m.content),
    model: m.model || null,
    createdAt: m.createdAt,
  }));

  return {
    ok: true,
    conversation: formatConversationMeta(row),
    messages,
  };
}

/**
 * Appends a sanitized message strictly after verifying conversation ownership and scope.
 */
export async function appendMessage({
  conversationId,
  ownerUserId,
  assistantType,
  businessId = null,
  storefrontSlug = null,
  role,
  content,
  model = null,
}) {
  if (!isValidUuid(ownerUserId) || !VALID_ASSISTANT_TYPES.includes(assistantType)) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  if (!isValidUuid(conversationId)) {
    return { ok: false, status: 422, code: "INVALID_CONVERSATION_ID", message: "Invalid conversation ID." };
  }
  const safeRole = role === "user" || role === "model" ? role : null;
  if (!safeRole) {
    return { ok: false, status: 422, code: "INVALID_ROLE", message: "Unsupported message role." };
  }
  const safeContent = sanitizeStoredContent(content);
  if (!safeContent) {
    return { ok: false, status: 422, code: "EMPTY_MESSAGE", message: "Message content cannot be empty." };
  }

  const check = await executeAdminGraphql(
    `query CheckAiConvOwner($id: UUID!) {
      aiConversation(id: $id) {
        id ownerUserId assistantType businessId storefrontSlug isDeleted
      }
    }`,
    { id: conversationId }
  );
  if (!assertOwnershipMatch(check?.aiConversation, { ownerUserId, assistantType, businessId, storefrontSlug })) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Conversation not found." };
  }

  const inserted = await executeAdminGraphql(
    `mutation InsertAiMessage($conversationId: UUID!, $role: String!, $content: String!, $model: String) {
      aiMessage_insert(data: {
        conversationId: $conversationId
        role: $role
        content: $content
        model: $model
      })
    }`,
    {
      conversationId,
      role: safeRole,
      content: safeContent,
      model: model ? String(model).slice(0, 80) : null,
    }
  );

  // Touch conversation updatedAt
  await executeAdminGraphql(
    `mutation TouchAiConversation($id: UUID!, $updatedAt: Timestamp!) {
      aiConversation_update(id: $id, data: { updatedAt: $updatedAt })
    }`,
    { id: conversationId, updatedAt: new Date().toISOString() }
  ).catch(() => null);

  return {
    ok: true,
    message: {
      id: inserted?.aiMessage_insert?.id || null,
      role: safeRole,
      content: safeContent,
      model: model || null,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Soft-deletes a conversation strictly after ownership verification.
 * Soft-deleted conversations are excluded from list, get, and append operations.
 */
export async function deleteConversation({
  conversationId,
  ownerUserId,
  assistantType,
  businessId = null,
  storefrontSlug = null,
}) {
  if (!isValidUuid(ownerUserId) || !VALID_ASSISTANT_TYPES.includes(assistantType)) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Authentication required." };
  }
  if (!isValidUuid(conversationId)) {
    return { ok: false, status: 422, code: "INVALID_CONVERSATION_ID", message: "Invalid conversation ID." };
  }

  const check = await executeAdminGraphql(
    `query CheckAiConvDelete($id: UUID!) {
      aiConversation(id: $id) {
        id ownerUserId assistantType businessId storefrontSlug isDeleted
      }
    }`,
    { id: conversationId }
  );
  if (!assertOwnershipMatch(check?.aiConversation, { ownerUserId, assistantType, businessId, storefrontSlug })) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Conversation not found." };
  }

  await executeAdminGraphql(
    `mutation SoftDeleteAiConversation($id: UUID!, $updatedAt: Timestamp!) {
      aiConversation_update(id: $id, data: { isDeleted: true, updatedAt: $updatedAt })
    }`,
    { id: conversationId, updatedAt: new Date().toISOString() }
  );

  return { ok: true, deletedId: conversationId };
}
