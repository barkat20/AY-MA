import fs from "node:fs";
import path from "node:path";

const MIME_BY_EXT = {
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".opus": "audio/opus",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
};

const resolvedPageTokenCache = new Map();

function getEffectiveFacebookToken(rawToken) {
  if (!rawToken) return "";
  return resolvedPageTokenCache.get(rawToken)?.pageToken || rawToken;
}

function getEndpointAndToken(channel, envSettings, accountId = "") {
  const version = envSettings.graphApiVersion || "v21.0";
  const pageToken = getEffectiveFacebookToken(envSettings.pageAccessToken);
  if (channel === "instagram") {
    const token = envSettings.igAccessToken
      ? envSettings.igAccessToken === envSettings.pageAccessToken
        ? pageToken
        : envSettings.igAccessToken
      : pageToken;
    if (envSettings.igUseInstagramGraph || token.startsWith("IGAA")) {
      return {
        endpoint: `https://graph.instagram.com/${version}/me/messages`,
        token,
      };
    }
    const targetId =
      envSettings.igAccountId ||
      (envSettings.hasDedicatedIgToken && accountId ? accountId : "me");
    return {
      endpoint: `https://graph.facebook.com/${version}/${encodeURIComponent(targetId)}/messages`,
      token,
    };
  }

  return {
    endpoint: `https://graph.facebook.com/${version}/me/messages`,
    token: pageToken,
  };
}

export async function sendTextMessage({
  channel,
  recipientId,
  recipient,
  accountId = "",
  text,
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const { endpoint, token } = getEndpointAndToken(channel, envSettings, accountId);
  if (!token) {
    return {
      ok: false,
      channel,
      type: "text",
      error: `Missing access token for ${channel}`,
    };
  }

  const targetRecipient = recipient || { id: recipientId };
  const payload = {
    recipient: targetRecipient,
    message: { text },
  };
  if (channel === "facebook" && !targetRecipient.comment_id) {
    payload.messaging_type = "RESPONSE";
  }

  const sendWithToken = async (authToken) => {
    const url = `${endpoint}?access_token=${encodeURIComponent(authToken)}`;
    const response = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  };

  let response;
  let data;
  try {
    ({ response, data } = await sendWithToken(token));
    if (
      !response.ok &&
      channel === "facebook" &&
      String(data?.error?.message || "").includes("Object with ID 'me'") &&
      !resolvedPageTokenCache.has(envSettings.pageAccessToken)
    ) {
      const ctx = await resolveFacebookPageContext({ envSettings, fetchFn });
      if (ctx.ok && ctx.pageToken && ctx.pageToken !== token) {
        ({ response, data } = await sendWithToken(ctx.pageToken));
      }
    }
  } catch (err) {
    return {
      ok: false,
      channel,
      type: "text",
      error: err?.message || "Network error sending text message",
    };
  }

  if (!response.ok) {
    const errMsg = data?.error?.message || `HTTP ${response.status}`;
    console.error(`[AY-MA] ${channel} text send failed:`, errMsg, data);
    return {
      ok: false,
      channel,
      type: "text",
      error: errMsg,
      data,
    };
  }

  return { ok: true, channel, type: "text", data };
}

export async function sendAudioMessage({
  channel,
  recipientId,
  recipient,
  accountId = "",
  voiceSource,
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const { endpoint, token } = getEndpointAndToken(channel, envSettings, accountId);
  if (!token) {
    return {
      ok: false,
      channel,
      type: "audio",
      error: `Missing access token for ${channel}`,
    };
  }

  if (!voiceSource?.ready) {
    return {
      ok: false,
      channel,
      type: "audio",
      error: "No voice message file or voice URL configured",
    };
  }

  const targetRecipient = recipient || { id: recipientId };

  const trySendUrl = async () => {
    const payload = {
      recipient: targetRecipient,
      message: {
        attachment: {
          type: "audio",
          payload: {
            url: voiceSource.url,
            ...(channel === "facebook" && !targetRecipient.comment_id
              ? { is_reusable: true }
              : {}),
          },
        },
      },
    };
    if (channel === "facebook" && !targetRecipient.comment_id) {
      payload.messaging_type = "RESPONSE";
    }

    const sendWithToken = async (authToken) => {
      const url = `${endpoint}?access_token=${encodeURIComponent(authToken)}`;
      const response = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      return { response, data };
    };

    let response;
    let data;
    try {
      ({ response, data } = await sendWithToken(token));
      if (
        !response.ok &&
        channel === "facebook" &&
        String(data?.error?.message || "").includes("Object with ID 'me'") &&
        !resolvedPageTokenCache.has(envSettings.pageAccessToken)
      ) {
        const ctx = await resolveFacebookPageContext({ envSettings, fetchFn });
        if (ctx.ok && ctx.pageToken && ctx.pageToken !== token) {
          ({ response, data } = await sendWithToken(ctx.pageToken));
        }
      }
    } catch (err) {
      return {
        ok: false,
        channel,
        type: "audio",
        error: err?.message || "Network error sending audio URL",
      };
    }

    if (!response.ok) {
      const errMsg = data?.error?.message || `HTTP ${response.status}`;
      console.error(`[AY-MA] ${channel} audio URL send failed:`, errMsg, data);
      return {
        ok: false,
        channel,
        type: "audio",
        error: errMsg,
        data,
      };
    }
    return { ok: true, channel, type: "audio", mode: "url", data };
  };

  const trySendFacebookMultipart = async () => {
    const ext = path.extname(voiceSource.localPath).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || "audio/mpeg";
    const buffer = fs.readFileSync(voiceSource.localPath);
    const form = new FormData();
    form.append("recipient", JSON.stringify(targetRecipient));
    if (!targetRecipient.comment_id) {
      form.append("messaging_type", "RESPONSE");
    }
    form.append(
      "message",
      JSON.stringify({
        attachment: {
          type: "audio",
          payload: { is_reusable: true },
        },
      })
    );
    form.append(
      "filedata",
      new Blob([buffer], { type: mimeType }),
      path.basename(voiceSource.localPath)
    );

    const url = `${endpoint}?access_token=${encodeURIComponent(token)}`;
    let response;
    let data;
    try {
      response = await fetchFn(url, {
        method: "POST",
        body: form,
      });
      data = await response.json().catch(() => ({}));
    } catch (err) {
      return {
        ok: false,
        channel,
        type: "audio",
        error: err?.message || "Network error uploading audio",
      };
    }
    if (!response.ok) {
      const errMsg = data?.error?.message || `HTTP ${response.status}`;
      console.error(`[AY-MA] ${channel} multipart audio upload failed:`, errMsg, data);
      return {
        ok: false,
        channel,
        type: "audio",
        error: errMsg,
        data,
      };
    }
    return { ok: true, channel, type: "audio", mode: "multipart", data };
  };

  // On Facebook Messenger, direct multipart filedata upload avoids Meta URL-crawler failures (#100 / 2018007)
  if (channel === "facebook" && voiceSource.localPath && fs.existsSync(voiceSource.localPath)) {
    const multiRes = await trySendFacebookMultipart();
    if (multiRes.ok || !voiceSource.url) return multiRes;
  }

  if (voiceSource.url) {
    const urlRes = await trySendUrl();
    if (urlRes.ok) return urlRes;
    if (channel === "facebook" && voiceSource.localPath && fs.existsSync(voiceSource.localPath)) {
      return trySendFacebookMultipart();
    }
    return urlRes;
  }

  if (channel === "facebook" && voiceSource.localPath) {
    return trySendFacebookMultipart();
  }

  return {
    ok: false,
    channel,
    type: "audio",
    error:
      "Instagram requires Public Base URL or External Voice URL so Meta can fetch your voice audio file via HTTPS",
  };
}

export async function replyToComment({
  channel,
  commentId,
  text,
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const pageToken = getEffectiveFacebookToken(envSettings.pageAccessToken);
  const token =
    channel === "instagram"
      ? envSettings.igAccessToken
        ? envSettings.igAccessToken === envSettings.pageAccessToken
          ? pageToken
          : envSettings.igAccessToken
        : pageToken
      : pageToken;

  if (!token) {
    return {
      ok: false,
      channel,
      type: "comment_reply",
      error: `Missing access token for ${channel}`,
    };
  }
  if (!commentId) {
    return {
      ok: false,
      channel,
      type: "comment_reply",
      error: "Missing commentId",
    };
  }

  const isIgGraph =
    channel === "instagram" &&
    (envSettings.igUseInstagramGraph || token.startsWith("IGAA"));

  const base = isIgGraph
    ? `https://graph.instagram.com/${version}`
    : `https://graph.facebook.com/${version}`;

  const edge = channel === "instagram" ? "replies" : "comments";
  const url = `${base}/${encodeURIComponent(
    commentId
  )}/${edge}?access_token=${encodeURIComponent(token)}`;

  let response;
  let data;
  try {
    response = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });
    data = await response.json().catch(() => ({}));
  } catch (err) {
    return {
      ok: false,
      channel,
      type: "comment_reply",
      error: err?.message || "Network error replying to comment",
    };
  }
  if (!response.ok) {
    const errMsg = data?.error?.message || `HTTP ${response.status}`;
    console.error(`[AY-MA] ${channel} comment reply failed:`, errMsg, data);
    return {
      ok: false,
      channel,
      type: "comment_reply",
      error: errMsg,
      data,
    };
  }

  return { ok: true, channel, type: "comment_reply", data };
}

export async function fetchSenderProfile({
  channel,
  senderId,
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const token =
    channel === "instagram"
      ? envSettings.igAccessToken || envSettings.pageAccessToken
      : envSettings.pageAccessToken;

  if (!token || !senderId) return null;

  const isIgGraph =
    channel === "instagram" &&
    (envSettings.igUseInstagramGraph || token.startsWith("IGAA"));

  const base = isIgGraph
    ? `https://graph.instagram.com/${version}`
    : `https://graph.facebook.com/${version}`;

  const fields =
    channel === "facebook" ? "first_name,last_name,name,gender" : "name,username";

  const tryFetch = async (authToken) => {
    if (!authToken) return null;
    const url = `${base}/${encodeURIComponent(
      senderId
    )}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(
      authToken
    )}`;
    try {
      const response = await fetchFn(url, {
        method: "GET",
        signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  };

  const primary = await tryFetch(token);
  if (primary) return primary;

  if (
    channel === "instagram" &&
    !isIgGraph &&
    envSettings.pageAccessToken &&
    envSettings.pageAccessToken !== token
  ) {
    return await tryFetch(envSettings.pageAccessToken);
  }

  return null;
}

export async function fetchCommentDetails({
  channel,
  commentId,
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const pageToken = getEffectiveFacebookToken(envSettings.pageAccessToken);
  const token =
    channel === "instagram"
      ? envSettings.igAccessToken
        ? envSettings.igAccessToken === envSettings.pageAccessToken
          ? pageToken
          : envSettings.igAccessToken
        : pageToken
      : pageToken;

  if (!token || !commentId) return null;

  const isIgGraph =
    channel === "instagram" &&
    (envSettings.igUseInstagramGraph || token.startsWith("IGAA"));
  const base = isIgGraph
    ? `https://graph.instagram.com/${version}`
    : `https://graph.facebook.com/${version}`;
  const fields =
    channel === "instagram"
      ? "text,from,timestamp"
      : "message,from,parent,created_time";

  const url = `${base}/${encodeURIComponent(
    commentId
  )}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(
    token
  )}`;

  try {
    const response = await fetchFn(url, {
      method: "GET",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return {
      text:
        typeof data.message === "string"
          ? data.message
          : typeof data.text === "string"
          ? data.text
          : "",
      senderId: data.from?.id ? String(data.from.id) : "",
      senderName: data.from?.name || data.from?.username || "",
      createdTime: data.created_time || data.timestamp || null,
    };
  } catch {
    return null;
  }
}

export async function resolveFacebookPageContext({
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const rawToken = envSettings.pageAccessToken;
  if (!rawToken) {
    return {
      ok: false,
      pageId: "",
      pageName: "",
      pageToken: "",
      isUserToken: false,
      error: "Facebook Page Access Token is not configured",
    };
  }

  const cached = resolvedPageTokenCache.get(rawToken);
  if (cached?.pageToken && cached?.pageId) {
    return { ok: true, ...cached };
  }

  try {
    const meRes = await fetchFn(
      `https://graph.facebook.com/${version}/me?fields=id,name&access_token=${encodeURIComponent(
        rawToken
      )}`,
      { method: "GET", signal: AbortSignal.timeout(5000) }
    );
    const meData = await meRes.json().catch(() => ({}));
    if (!meRes.ok) {
      return {
        ok: false,
        pageId: "",
        pageName: "",
        pageToken: rawToken,
        isUserToken: false,
        error: meData?.error?.message || `HTTP ${meRes.status}`,
      };
    }

    const acctRes = await fetchFn(
      `https://graph.facebook.com/${version}/me/accounts?fields=id,name,access_token&limit=50&access_token=${encodeURIComponent(
        rawToken
      )}`,
      { method: "GET", signal: AbortSignal.timeout(5000) }
    );
    if (acctRes.ok) {
      const acctData = await acctRes.json().catch(() => ({}));
      const pages = Array.isArray(acctData.data) ? acctData.data : [];
      const validPages = pages.filter((p) => p?.id && p?.access_token);
      const pageWithToken =
        (envSettings.pageId &&
          validPages.find((p) => String(p.id) === String(envSettings.pageId))) ||
        validPages[0];
      if (pageWithToken) {
        const ctx = {
          pageId: String(pageWithToken.id),
          pageName: pageWithToken.name || "",
          pageToken: String(pageWithToken.access_token),
          isUserToken: true,
        };
        resolvedPageTokenCache.set(rawToken, ctx);
        return { ok: true, ...ctx };
      }
      if (pages.length === 0) {
        return {
          ok: false,
          pageId: "",
          pageName: "",
          pageToken: rawToken,
          isUserToken: true,
          error:
            "You pasted a User Token with no Facebook Page attached. Select your Page token in Graph API Explorer.",
        };
      }
    }

    return {
      ok: true,
      pageId: String(meData.id || ""),
      pageName: meData.name || "",
      pageToken: rawToken,
      isUserToken: false,
    };
  } catch (err) {
    return {
      ok: false,
      pageId: "",
      pageName: "",
      pageToken: rawToken,
      isUserToken: false,
      error: err.message,
    };
  }
}

export async function testInstagramConnection({
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const token = envSettings.igAccessToken || envSettings.pageAccessToken;
  if (!token) {
    return { ok: false, error: "Instagram Access Token is not configured" };
  }
  const isIgGraph = envSettings.igUseInstagramGraph || token.startsWith("IGAA");
  const base = isIgGraph
    ? `https://graph.instagram.com/${version}`
    : `https://graph.facebook.com/${version}`;
  const target = !isIgGraph && envSettings.igAccountId ? envSettings.igAccountId : "me";
  const fields = isIgGraph ? "id,username" : "id,name,username";
  try {
    const res = await fetchFn(
      `${base}/${encodeURIComponent(target)}?fields=${encodeURIComponent(
        fields
      )}&access_token=${encodeURIComponent(token)}`,
      { method: "GET", signal: AbortSignal.timeout(5000) }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      id: data.id || target,
      username: data.username || data.name || "",
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function getFacebookPageSubscriptions({
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const ctx = await resolveFacebookPageContext({ envSettings, fetchFn });
  if (!ctx.ok || !ctx.pageId) {
    return {
      ok: false,
      pageId: ctx.pageId || "",
      pageName: ctx.pageName || "",
      subscribedFields: [],
      feedSubscribed: false,
      error: ctx.error || "Could not resolve Facebook Page",
    };
  }

  try {
    const subRes = await fetchFn(
      `https://graph.facebook.com/${version}/${encodeURIComponent(
        ctx.pageId
      )}/subscribed_apps?access_token=${encodeURIComponent(ctx.pageToken)}`,
      { method: "GET", signal: AbortSignal.timeout(5000) }
    );
    const subData = await subRes.json().catch(() => ({}));
    if (!subRes.ok) {
      return {
        ok: false,
        pageId: ctx.pageId,
        pageName: ctx.pageName,
        subscribedFields: [],
        feedSubscribed: false,
        error: subData?.error?.message || `HTTP ${subRes.status}`,
      };
    }

    const fields = Array.isArray(subData.data)
      ? subData.data.flatMap((app) =>
          Array.isArray(app.subscribed_fields) ? app.subscribed_fields : []
        )
      : [];
    const uniqueFields = Array.from(new Set(fields));
    return {
      ok: true,
      pageId: ctx.pageId,
      pageName: ctx.pageName,
      isUserTokenExchanged: ctx.isUserToken,
      subscribedFields: uniqueFields,
      feedSubscribed: uniqueFields.includes("feed"),
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      pageId: ctx.pageId,
      pageName: ctx.pageName,
      subscribedFields: [],
      feedSubscribed: false,
      error: err.message,
    };
  }
}

export async function subscribeFacebookPageWebhook({
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const ctx = await resolveFacebookPageContext({ envSettings, fetchFn });
  if (!ctx.ok || !ctx.pageId) {
    return {
      ok: false,
      feedSubscribed: false,
      error: ctx.error || "Could not resolve Facebook Page",
    };
  }

  const desiredFields = "messages,messaging_postbacks,feed";
  try {
    const response = await fetchFn(
      `https://graph.facebook.com/${version}/${encodeURIComponent(
        ctx.pageId
      )}/subscribed_apps?subscribed_fields=${encodeURIComponent(
        desiredFields
      )}&access_token=${encodeURIComponent(ctx.pageToken)}`,
      { method: "POST", signal: AbortSignal.timeout(5000) }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const rawErr = data?.error?.message || `HTTP ${response.status}`;
      return {
        ok: false,
        feedSubscribed: false,
        error: rawErr,
        data,
      };
    }
    const status = await getFacebookPageSubscriptions({ envSettings, fetchFn });
    return { ok: true, ...status };
  } catch (err) {
    return {
      ok: false,
      feedSubscribed: false,
      error: err.message,
    };
  }
}

export async function fetchRecentUnansweredComments({
  channel = "facebook",
  maxAgeMinutes = 15,
  envSettings,
  fetchFn = globalThis.fetch,
}) {
  const version = envSettings.graphApiVersion || "v21.0";
  const cutoffMs =
    maxAgeMinutes > 0 ? Date.now() - maxAgeMinutes * 60 * 1000 : 0;

  if (channel === "facebook") {
    const ctx = await resolveFacebookPageContext({ envSettings, fetchFn });
    if (!ctx.ok || !ctx.pageId) {
      return {
        ok: false,
        error: ctx.error || "Facebook Page Access Token missing",
        comments: [],
      };
    }
    try {
      const pageId = ctx.pageId;
      const feedFields =
        "id,comments.order(reverse_chronological).limit(10){id,message,from,created_time,comments.limit(5){from}}";
      const feedRes = await fetchFn(
        `https://graph.facebook.com/${version}/${encodeURIComponent(
          pageId
        )}/feed?fields=${encodeURIComponent(
          feedFields
        )}&limit=10&access_token=${encodeURIComponent(ctx.pageToken)}`,
        { method: "GET", signal: AbortSignal.timeout(6000) }
      );
      const feedData = await feedRes.json().catch(() => ({}));
      if (!feedRes.ok) {
        return {
          ok: false,
          error: feedData?.error?.message || `HTTP ${feedRes.status}`,
          comments: [],
        };
      }

      const comments = [];
      for (const post of Array.isArray(feedData.data) ? feedData.data : []) {
        const list = Array.isArray(post.comments?.data) ? post.comments.data : [];
        for (const c of list) {
          const commentId = c.id ? String(c.id) : "";
          const text = typeof c.message === "string" ? c.message : "";
          const senderId = c.from?.id ? String(c.from.id) : "";
          const senderName = c.from?.name || "";
          if (!commentId || !text.trim()) continue;
          if (senderId && pageId && senderId === pageId) continue;

          const createdMs = c.created_time ? Date.parse(c.created_time) : NaN;
          if (cutoffMs && Number.isFinite(createdMs) && createdMs < cutoffMs) {
            continue;
          }

          const replies = Array.isArray(c.comments?.data) ? c.comments.data : [];
          const hasPageReply =
            Boolean(pageId) &&
            replies.some((r) => String(r.from?.id || "") === pageId);
          if (hasPageReply) continue;

          comments.push({
            channel: "facebook",
            commentId,
            postId: post.id ? String(post.id) : "",
            parentId: post.id ? String(post.id) : "",
            senderId,
            senderName,
            recipientId: pageId,
            text,
            createdTime: c.created_time || null,
          });
        }
      }
      return { ok: true, pageId, comments };
    } catch (err) {
      return { ok: false, error: err.message, comments: [] };
    }
  }

  return { ok: false, error: `Unsupported channel: ${channel}`, comments: [] };
}
