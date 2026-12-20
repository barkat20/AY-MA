import crypto from "node:crypto";
import {
  AUDIO_DIR,
  getDefaultProduct,
  interpolateTemplate,
  resolveVoiceSource,
} from "./config.js";
import { analyzeConversationTurn, matchProductInText } from "./detector.js";
import {
  findWilayaInText,
  formatWilayaReply,
  getWilayaByCode,
  isExplicitProductPriceQuestion,
} from "./deliveryTariffs.js";
import {
  detectSenderGender,
  formatAskWilayaPrompt,
} from "./genderDetector.js";
import {
  fetchCommentDetails,
  fetchSenderProfile,
  replyToComment,
  sendAudioMessage,
  sendTextMessage,
} from "./metaClient.js";
import {
  extractOrderDetails,
  isOrderMessage,
  isStoreOrderPromptEcho,
} from "./orderDetector.js";
import {
  generateVoiceAudio,
  resolveAvailableTtsProviders,
  stripLeadingGreeting,
} from "./voiceGenerator.js";
import {
  buildGentleClarification,
  listenAndUnderstandVoice,
} from "./voiceListener.js";
import {
  buildTrackingCard,
  fetchCourierTracking,
  formatTrackingReplyMessage,
  mapCourierRawStatus,
} from "./courierTracker.js";

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) return true;
  if (!rawBody || !signatureHeader || typeof signatureHeader !== "string") {
    return false;
  }
  const expectedPrefix = "sha256=";
  if (!signatureHeader.startsWith(expectedPrefix)) {
    return false;
  }
  const providedHex = signatureHeader.slice(expectedPrefix.length);
  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");

  const providedBuf = Buffer.from(providedHex, "utf8");
  const expectedBuf = Buffer.from(expectedHex, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function extractMessagingEvents(payload) {
  if (!payload || typeof payload !== "object") return [];
  let channel = null;
  if (payload.object === "page") channel = "facebook";
  else if (payload.object === "instagram") channel = "instagram";
  else return [];

  const events = [];
  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  for (const entry of entries) {
    const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    const items = [...messaging];

    for (const change of changes) {
      if (change?.field === "messages" && change?.value) {
        items.push(change.value);
      }
    }

    for (const item of items) {
      if (!item?.message || item.message.is_echo) continue;
      const senderId = item?.sender?.id;
      const recipientId = item?.recipient?.id || entry?.id || "";
      const messageId = item?.message?.mid || null;
      const text = typeof item.message.text === "string" ? item.message.text : "";
      const attachments = Array.isArray(item.message.attachments)
        ? item.message.attachments
        : [];
      const audioAttachment = attachments.find(
        (att) =>
          (att?.type === "audio" || att?.type === "voice") &&
          typeof att?.payload?.url === "string" &&
          att.payload.url.trim()
      );
      const audioUrl = audioAttachment ? audioAttachment.payload.url.trim() : "";

      if (!senderId || (!text.trim() && !audioUrl)) continue;
      events.push({
        channel,
        senderId,
        recipientId,
        messageId,
        text,
        audioUrl,
      });
    }
  }
  return events;
}

export function extractEchoMessages(payload) {
  if (!payload || typeof payload !== "object") return [];
  let channel = null;
  if (payload.object === "page") channel = "facebook";
  else if (payload.object === "instagram") channel = "instagram";
  else return [];

  const echoes = [];
  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  for (const entry of entries) {
    const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    const items = [...messaging];
    for (const change of changes) {
      if (change?.field === "messages" && change?.value) {
        items.push(change.value);
      }
    }
    for (const item of items) {
      if (!item?.message?.is_echo) continue;
      const customerId = item?.recipient?.id;
      const messageId = item?.message?.mid || null;
      const text = typeof item.message.text === "string" ? item.message.text : "";
      if (customerId && text) {
        echoes.push({ channel, customerId, messageId, text });
      }
    }
  }
  return echoes;
}

export async function resolveEffectiveVoiceForProduct({
  config,
  envSettings,
  staticVoiceSource,
  matchedProduct,
  audioDir,
  fetchFn,
  overrides = {},
}) {
  const vg = config?.messaging?.voiceGenerator;
  const fallbackStatic =
    matchedProduct?.voiceFile || matchedProduct?.voiceUrl
      ? resolveVoiceSource(config, envSettings, audioDir, matchedProduct)
      : staticVoiceSource;

  if (vg?.enabled === true) {
    let genError = null;
    try {
      const gen = await generateVoiceAudio({
        config,
        envSettings,
        product: matchedProduct,
        audioDir,
        fetchFn,
        overrides,
      });
      if (gen.ok) {
        return {
          ...gen,
          generated: true,
        };
      }
      genError = gen.error || "Voice generation failed";
    } catch (err) {
      genError = err?.message || "Voice generation failed";
    }

    if (vg.fallbackToStaticVoice !== false && fallbackStatic?.ready) {
      return fallbackStatic;
    }
    return {
      ready: false,
      mode: "generator_failed",
      url: null,
      localPath: null,
      filename: null,
      error: genError,
    };
  }

  if (!fallbackStatic?.ready) {
    const hasTtsKey = Object.values(resolveAvailableTtsProviders(envSettings)).some(Boolean);
    if (hasTtsKey) {
      return {
        ...fallbackStatic,
        ready: false,
        error:
          "AI Voice Generator is OFF and no static audio file is uploaded. Turn ON 'AI Darija Voice Generator' in Voice & Audio settings, or choose AI Female/Male in Voice Reply.",
      };
    }
  }

  return fallbackStatic;
}

export function resolveIntentOutputPlan(intent, config, rule = null) {
  const globalOrder = config?.messaging?.sendOrder || "text_then_voice";
  const modes = config?.messaging?.intentModes || {};

  if (intent === "custom_rule" && rule) {
    const mode = rule.responseMode || "both";
    return {
      mode,
      sendText: mode !== "voice_only",
      sendVoice: mode !== "text_only",
      order: rule.sendOrder === "voice_then_text" ? "voice_then_text" : "text_then_voice",
    };
  }

  const bothOrder = globalOrder === "voice_then_text" ? "voice_then_text" : "text_then_voice";

  if (config?.messaging?.fullAiManager?.enabled === true) {
    const mode = config.messaging.fullAiManager.responseMode || "both";
    return {
      mode,
      sendText: mode !== "voice_only",
      sendVoice: mode !== "text_only",
      order: bothOrder,
    };
  }

  if (intent === "send_voice_and_price") {
    const override = modes.priceInquiry || "default";
    if (override === "text_only") {
      return { mode: "text_only", sendText: true, sendVoice: false, order: bothOrder };
    }
    if (override === "voice_only") {
      return { mode: "voice_only", sendText: false, sendVoice: true, order: bothOrder };
    }
    if (override === "both") {
      return { mode: "both", sendText: true, sendVoice: true, order: bothOrder };
    }
    return {
      mode: globalOrder,
      sendText: globalOrder !== "voice_only",
      sendVoice: globalOrder !== "text_only",
      order: bothOrder,
    };
  }

  const modeKeyMap = {
    send_delivery_tariff: "deliveryTariff",
    ask_wilaya: "askWilaya",
    answer_smart: "smartFaq",
    general_reply: "generalReply",
  };
  const key = modeKeyMap[intent];
  const mode = (key && modes[key]) || "text_only";
  return {
    mode,
    sendText: mode !== "voice_only",
    sendVoice: mode !== "text_only",
    order: bothOrder,
  };
}

export async function resolveVoiceForReply({
  intent,
  rule = null,
  textToSpeak = "",
  customScript = "",
  config,
  envSettings,
  staticVoiceSource,
  matchedProduct,
  audioDir,
  fetchFn,
  voiceOverrides = {},
}) {
  if (intent === "custom_rule" && rule) {
    if (rule.voiceSource === "uploaded_file" && rule.voiceFile) {
      return resolveVoiceSource(config, envSettings, audioDir, {
        voiceFile: rule.voiceFile,
        voiceUrl: "",
      });
    }
    if (rule.voiceSource === "external_url" && rule.voiceUrl) {
      return resolveVoiceSource(config, envSettings, audioDir, {
        voiceFile: "",
        voiceUrl: rule.voiceUrl,
      });
    }
    const scriptText = String(customScript || textToSpeak || "").trim();
    const overrides = {
      ...(rule.voiceGender && rule.voiceGender !== "auto"
        ? { gender: rule.voiceGender, voiceId: "" }
        : {}),
      ...voiceOverrides,
    };
    try {
      const gen = await generateVoiceAudio({
        config,
        envSettings,
        product: matchedProduct,
        customText: scriptText,
        audioDir,
        fetchFn,
        overrides,
      });
      if (gen.ok) return { ...gen, generated: true };
      return {
        ready: false,
        mode: "generator_failed",
        url: null,
        localPath: null,
        filename: null,
        error: gen.error,
      };
    } catch (err) {
      return {
        ready: false,
        mode: "generator_failed",
        url: null,
        localPath: null,
        filename: null,
        error: err?.message || "Voice generation failed",
      };
    }
  }

  if (intent === "send_voice_and_price") {
    const fullAiVoiceActive =
      config?.messaging?.fullAiManager?.enabled === true &&
      config?.messaging?.fullAiManager?.responseMode !== "text_only";
    const effectiveConfig = fullAiVoiceActive
      ? {
          ...config,
          messaging: {
            ...config.messaging,
            voiceGenerator: {
              ...(config.messaging?.voiceGenerator || {}),
              enabled: true,
            },
          },
        }
      : config;

    return resolveEffectiveVoiceForProduct({
      config: effectiveConfig,
      envSettings,
      staticVoiceSource,
      matchedProduct,
      audioDir,
      fetchFn,
      overrides: voiceOverrides,
    });
  }

  // Built-in delivery / ask_wilaya / smartFaq / generalReply when set to voice_only or both
  const scriptText = String(customScript || textToSpeak || "").trim();
  if (config?.messaging?.voiceGenerator?.enabled === true || scriptText) {
    try {
      const gen = await generateVoiceAudio({
        config,
        envSettings,
        product: matchedProduct,
        customText: scriptText,
        audioDir,
        fetchFn,
        overrides: voiceOverrides,
      });
      if (gen.ok) return { ...gen, generated: true };
      if (staticVoiceSource?.ready && config?.messaging?.voiceGenerator?.fallbackToStaticVoice !== false) {
        return staticVoiceSource;
      }
      return {
        ready: false,
        mode: "generator_failed",
        url: null,
        localPath: null,
        filename: null,
        error: gen.error,
      };
    } catch (err) {
      if (staticVoiceSource?.ready && config?.messaging?.voiceGenerator?.fallbackToStaticVoice !== false) {
        return staticVoiceSource;
      }
      return {
        ready: false,
        mode: "generator_failed",
        url: null,
        localPath: null,
        filename: null,
        error: err?.message || "Voice generation failed",
      };
    }
  }

  return staticVoiceSource;
}

export function resolvePriceReplyForProduct(
  config,
  product,
  { omitGreeting = false } = {}
) {
  const hasRealProducts =
    Array.isArray(config?.products) && config.products.some((p) => p.active !== false);
  const defaultTemplate = hasRealProducts
    ? config?.pricing?.enableAlfDisplay !== false
      ? "مرحباً بك في {storeName} ❤️\nسعر {productName}: {price} {currency} ({priceAlf} ألف)\nالتوصيل متوفر لجميع الولايات 🚚"
      : "مرحباً بك في {storeName} ❤️\nسعر {productName}: {price} {currency}\nالتوصيل متوفر لجميع الولايات 🚚"
    : "";
  const rawTemplate =
    (product?.priceReplyText && product.priceReplyText.trim()) ||
    (config?.messaging?.priceReplyText && config.messaging.priceReplyText.trim()) ||
    defaultTemplate;
  const text = interpolateTemplate(rawTemplate, config, product);
  return omitGreeting ? stripLeadingGreeting(text, { keepIfOnlyGreeting: true }) : text;
}

export async function handleUnclearVoiceOutcome({
  listenerResult = {},
  channel = "instagram",
  senderId = "simulator",
  recipientId = "",
  config = {},
  envSettings = {},
  staticVoiceSource = null,
  audioDir = AUDIO_DIR,
  store = null,
  fetchFn = globalThis.fetch,
  simulateOnly = false,
  voiceOverrides = {},
}) {
  const agentName = config?.brand?.agentName || "AY-MA";
  const vl = config?.messaging?.voiceListener || {};
  const mode = vl.unclearResponseMode || "text_only";
  const sendOrder =
    config?.messaging?.sendOrder === "voice_then_text" ? "voice_then_text" : "text_then_voice";

  const previousUnclear = store ? store.getVoiceUnclearCount(channel, senderId) : 0;
  store?.incrementVoiceUnclearCount(channel, senderId);

  if (previousUnclear >= 1) {
    store?.addConversationTurn(channel, senderId, "customer", "[Voice message - unclear again]");
    const record = {
      channel,
      senderId,
      incomingText: "[voice_note]",
      provider: listenerResult?.provider || "voice-listener",
      unclearPart: listenerResult?.unclearPart || null,
      action: simulateOnly ? "simulated_voice_unclear_repeat" : "ignored_voice_unclear_repeat",
      reason: listenerResult?.unclearPart
        ? `Could not understand customer voice again (${listenerResult.unclearPart}) — staying silent`
        : "Could not understand customer voice message again — staying silent",
      results: [],
    };
    store?.addLog(record);
    return {
      firstTime: false,
      clarifyText: null,
      replySteps: [],
      actions: [],
      record,
    };
  }

  const clarifyText = buildGentleClarification({ listenerResult, config });
  const sendText = mode !== "voice_only";
  const sendVoice = mode !== "text_only";

  let effectiveVoice = null;
  if (sendVoice) {
    effectiveVoice = await resolveVoiceForReply({
      intent: "general_reply",
      textToSpeak: clarifyText,
      customScript: clarifyText,
      config,
      envSettings,
      staticVoiceSource,
      matchedProduct: getDefaultProduct(config),
      audioDir,
      fetchFn,
      voiceOverrides,
    });
  }

  const actions = [];
  const replySteps = [];

  if (simulateOnly) {
    const voiceStep = sendVoice
      ? {
          type: "audio",
          ready: Boolean(effectiveVoice?.ready),
          generated: Boolean(effectiveVoice?.generated),
          ttsProvider: effectiveVoice?.provider || null,
          voiceId: effectiveVoice?.voiceId || null,
          generatedScript: effectiveVoice?.script || null,
          error: effectiveVoice?.error || null,
          filename: effectiveVoice?.filename || null,
          previewUrl:
            effectiveVoice?.previewUrl ||
            (effectiveVoice?.filename
              ? `${String(envSettings?.mediaBasePath || "/media").replace(/\/+$/, "")}/${encodeURIComponent(effectiveVoice.filename)}`
              : effectiveVoice?.url || null),
        }
      : null;
    const textStep = sendText ? { type: "text", text: clarifyText } : null;
    if (sendText && sendVoice) {
      if (sendOrder === "voice_then_text") {
        if (voiceStep) replySteps.push(voiceStep);
        if (textStep) replySteps.push(textStep);
      } else {
        if (textStep) replySteps.push(textStep);
        if (voiceStep) replySteps.push(voiceStep);
      }
    } else if (sendVoice && voiceStep) {
      replySteps.push(voiceStep);
    } else if (textStep) {
      replySteps.push(textStep);
    }
  } else {
    const doText = async () =>
      sendTextMessage({
        channel,
        recipientId: senderId,
        accountId: recipientId,
        text: clarifyText,
        envSettings,
        fetchFn,
      });
    const doVoice = async () =>
      sendAudioMessage({
        channel,
        recipientId: senderId,
        accountId: recipientId,
        voiceSource: effectiveVoice,
        envSettings,
        fetchFn,
      });

    if (sendText && sendVoice) {
      if (sendOrder === "voice_then_text") {
        actions.push(await doVoice());
        actions.push(await doText());
      } else {
        actions.push(await doText());
        actions.push(await doVoice());
      }
    } else if (sendVoice) {
      actions.push(await doVoice());
    } else if (sendText) {
      actions.push(await doText());
    }

    for (const r of actions) {
      if (r?.data?.message_id) store?.markBotSentMessageId(r.data.message_id);
    }
  }

  store?.addConversationTurn(channel, senderId, "customer", "[Voice message - unclear]");
  store?.addConversationTurn(channel, senderId, agentName, clarifyText);

  const record = {
    channel,
    senderId,
    incomingText: "[voice_note]",
    provider: listenerResult?.provider || "voice-listener",
    unclearPart: listenerResult?.unclearPart || null,
    action: simulateOnly ? "simulated_voice_unclear_first" : "replied_voice_unclear_first",
    reason: listenerResult?.unclearPart
      ? `Unclear voice (${listenerResult.unclearPart}) — asked gently once`
      : "Unclear voice — asked gently once",
    results: actions,
  };
  store?.addLog(record);

  return {
    firstTime: true,
    clarifyText,
    replySteps,
    actions,
    record,
  };
}

export async function handleSingleEvent({
  event,
  config,
  envSettings,
  voiceSource,
  audioDir = AUDIO_DIR,
  store,
  fetchFn = globalThis.fetch,
}) {
  const agentName = config?.brand?.agentName || "AY-MA";
  const messagingCfg = config?.messaging || {};

  const run = async () => {
    if (config.enabled === false) {
      const skipped = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_agent_stopped",
        reason: `${agentName} is stopped/paused in the dashboard`,
      };
      store?.addLog(skipped);
      return skipped;
    }

    if (!config.channels?.[event.channel]) {
      const skipped = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_channel_disabled",
      };
      store?.addLog(skipped);
      return skipped;
    }

    if (event.messageId && store?.hasSeenMessage(event.messageId)) {
      return {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_duplicate",
      };
    }
    if (event.messageId) {
      store?.markMessageSeen(event.messageId);
    }

    const isFirstMessage = store
      ? !store.hasSeenSender(event.channel, event.senderId)
      : false;
    store?.markSenderSeen(event.channel, event.senderId);

    if (event.audioUrl) {
      if (messagingCfg.voiceListener?.enabled === false) {
        const skipped = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: event.text || "[voice_note]",
          action: "ignored_voice_listener_disabled",
          reason: "Incoming voice listener is disabled",
          results: [],
        };
        store?.addLog(skipped);
        return skipped;
      }

      const takeoverMinutesPre = Number(messagingCfg.humanTakeoverMinutes ?? 30);
      const takeoverMsPre =
        Number.isFinite(takeoverMinutesPre) && takeoverMinutesPre > 0
          ? takeoverMinutesPre * 60 * 1000
          : 0;
      if (
        takeoverMsPre > 0 &&
        store?.isHumanTakeoverActive(event.channel, event.senderId, takeoverMsPre)
      ) {
        const skipped = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: event.text || "[voice_note]",
          action: "ignored_human_takeover",
          reason: `Human store owner replied within ${takeoverMinutesPre} min`,
          results: [],
        };
        store?.addLog(skipped);
        return skipped;
      }

      const preHistory = store ? store.getConversationHistory(event.channel, event.senderId) : [];
      const preKnownWilaya = store ? store.getKnownWilaya(event.channel, event.senderId) : null;
      const preAlreadyGreeted = preHistory.some(
        (h) => !["customer", "user"].includes(String(h?.role || "").toLowerCase())
      );
      let listenerResult;
      try {
        listenerResult = await listenAndUnderstandVoice({
          audioUrl: event.audioUrl,
          channel: event.channel,
          history: preHistory,
          alreadyGreeted: preAlreadyGreeted,
          knownWilaya: preKnownWilaya,
          config,
          envSettings,
          fetchFn,
        });
      } catch (err) {
        listenerResult = {
          understood: false,
          isError: true,
          clarity: "unclear",
          transcript: "",
          unclearPart: err.message,
          provider: "voice-listener:error",
        };
      }

      if (listenerResult.isError) {
        const record = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: "[voice_note]",
          provider: listenerResult.provider,
          action: "ignored_voice_listener_error",
          reason: `Voice listener error/timeout: ${listenerResult.unclearPart || "failed"}`,
          results: [],
        };
        store?.addLog(record);
        return record;
      }

      if (!listenerResult.understood) {
        const outcome = await handleUnclearVoiceOutcome({
          listenerResult,
          channel: event.channel,
          senderId: event.senderId,
          recipientId: event.recipientId,
          config,
          envSettings,
          staticVoiceSource: voiceSource,
          audioDir,
          store,
          fetchFn,
          simulateOnly: false,
        });
        return outcome.record;
      }

      store?.resetVoiceUnclearCount(event.channel, event.senderId);
      const combinedText = event.text?.trim()
        ? `${listenerResult.transcript}\n${event.text.trim()}`
        : listenerResult.transcript;
      event = {
        ...event,
        text: combinedText,
        voiceTranscript: listenerResult.transcript,
        voiceDetectedGender: listenerResult.detectedGender,
        preAnalyzedTurn: listenerResult.preAnalyzedTurn || null,
        isIncomingVoice: true,
      };
    } else {
      store?.resetVoiceUnclearCount(event.channel, event.senderId);
    }

    store?.addConversationTurn(
      event.channel,
      event.senderId,
      "customer",
      event.isIncomingVoice ? `[Voice]: ${event.text}` : event.text
    );

    if (isOrderMessage(event.text, config)) {
      store?.clearAwaitingWilaya(event.channel, event.senderId);
      store?.markOrderInProgress(event.channel, event.senderId);
      const extractedOrder = extractOrderDetails(event.text, config);
      const savedOrder = store?.addOrder({
        channel: event.channel,
        senderId: event.senderId,
        rawText: event.text,
        ...extractedOrder,
      });
      const skipped = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_order_message",
        reason: "Customer sent order/contact details",
        extractedOrder,
        savedOrder,
        results: [],
      };
      store?.addLog(skipped);
      return skipped;
    }

    if (
      store?.isOrderInProgress(event.channel, event.senderId) &&
      !isExplicitProductPriceQuestion(event.text, config)
    ) {
      const skipped = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_order_in_progress",
        reason: "Order confirmation in progress for this client",
        results: [],
      };
      store?.addLog(skipped);
      return skipped;
    }

    const takeoverMinutes = Number(messagingCfg.humanTakeoverMinutes ?? 30);
    const takeoverMs =
      Number.isFinite(takeoverMinutes) && takeoverMinutes > 0
        ? takeoverMinutes * 60 * 1000
        : 0;
    if (
      takeoverMs > 0 &&
      store?.isHumanTakeoverActive(event.channel, event.senderId, takeoverMs)
    ) {
      const skipped = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_human_takeover",
        reason: `Human store owner replied within ${takeoverMinutes} min`,
        results: [],
      };
      store?.addLog(skipped);
      return skipped;
    }

    const awaitingWilaya = store
      ? store.isAwaitingWilaya(event.channel, event.senderId)
      : false;
    if (awaitingWilaya && /^\s*0?(50|54|56)\s*$/.test(event.text.trim())) {
      const directMatch = findWilayaInText(event.text, { allowBareCode: true, config });
      if (!directMatch) {
        store.clearAwaitingWilaya(event.channel, event.senderId);
        const unavailableText =
          config?.delivery?.unavailableMessage ||
          "عذراً، التوصيل لهذه الولاية غير متوفر حالياً في جدول التوصيل.";
        const res = await sendTextMessage({
          channel: event.channel,
          recipientId: event.senderId,
          accountId: event.recipientId,
          text: unavailableText,
          envSettings,
          fetchFn,
        });
        if (res.data?.message_id) store.markBotSentMessageId(res.data.message_id);
        const record = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: event.text,
          action: "replied_delivery_unavailable",
          reason: "Zone code not in delivery tariff table",
          results: [res],
        };
        store.addLog(record);
        return record;
      }
    }

    const cooldownMinutes = Number(messagingCfg.replyCooldownMinutes ?? 1440);
    const cooldownMs =
      Number.isFinite(cooldownMinutes) && cooldownMinutes > 0
        ? cooldownMinutes * 60 * 1000
        : 0;
    const alreadySentVoice =
      cooldownMs > 0 && store
        ? store.hasRepliedToSender(event.channel, event.senderId, cooldownMs)
        : false;
    const knownWilaya = store
      ? store.getKnownWilaya(event.channel, event.senderId)
      : null;
    const history = store
      ? store.getConversationHistory(event.channel, event.senderId)
      : [];
    const alreadyGreeted =
      history.some(
        (h) => !["customer", "user"].includes(String(h?.role || "").toLowerCase())
      ) || alreadySentVoice;

    const turn = await analyzeConversationTurn({
      text: event.text,
      history,
      isFirstMessage: isFirstMessage && !alreadyGreeted,
      alreadyGreeted,
      alreadySentVoice,
      awaitingWilaya,
      knownWilaya,
      preAnalyzedTurn: event.preAnalyzedTurn || null,
      config,
      envSettings,
      fetchFn,
    });

    const memWilaya =
      getWilayaByCode(turn.detectedWilayaCode || turn.wilayaCode, config) ||
      findWilayaInText(event.text, { allowBareCode: awaitingWilaya, config });
    if (memWilaya && store?.setKnownWilaya) {
      store.setKnownWilaya(event.channel, event.senderId, memWilaya);
    }

    const matchedProduct =
      (config?.products || []).find((p) => p.id === turn.matchedProductId) ||
      matchProductInText(event.text, config) ||
      getDefaultProduct(config);

    const dispatchPlanActions = async ({
      intent,
      rule = null,
      replyText = "",
      voiceScript = "",
    }) => {
      const plan = resolveIntentOutputPlan(intent, config, rule);
      const skipAiRewrite = Boolean(
        turn.adaptedVoiceScript && voiceScript === turn.adaptedVoiceScript
      );
      const voicePromise = plan.sendVoice
        ? resolveVoiceForReply({
            intent,
            rule,
            textToSpeak: replyText,
            customScript: voiceScript,
            config,
            envSettings,
            staticVoiceSource: voiceSource,
            matchedProduct,
            audioDir,
            fetchFn,
            voiceOverrides: { omitGreeting: alreadyGreeted, skipAiRewrite },
          })
        : Promise.resolve(null);

      const actions = [];
      const doVoice = async (effectiveVoice) =>
        sendAudioMessage({
          channel: event.channel,
          recipientId: event.senderId,
          accountId: event.recipientId,
          voiceSource: effectiveVoice,
          envSettings,
          fetchFn,
        });
      const doText = async () => {
        if (!String(replyText || "").trim()) {
          return {
            ok: false,
            channel: event.channel,
            type: "text",
            error: "Reply text is empty",
          };
        }
        return sendTextMessage({
          channel: event.channel,
          recipientId: event.senderId,
          accountId: event.recipientId,
          text: replyText,
          envSettings,
          fetchFn,
        });
      };

      if (plan.sendText && plan.sendVoice) {
        if (plan.order === "voice_then_text") {
          const effectiveVoice = await voicePromise;
          actions.push(await doVoice(effectiveVoice));
          actions.push(await doText());
        } else {
          // Send written reply immediately while voice generates in parallel
          const [textRes, effectiveVoice] = await Promise.all([doText(), voicePromise]);
          actions.push(textRes);
          actions.push(await doVoice(effectiveVoice));
        }
      } else if (plan.sendVoice) {
        const effectiveVoice = await voicePromise;
        actions.push(await doVoice(effectiveVoice));
      } else if (plan.sendText) {
        actions.push(await doText());
      }

      for (const r of actions) {
        if (r.data?.message_id) store?.markBotSentMessageId(r.data.message_id);
      }
      return actions;
    };

    if (turn.intent === "custom_rule") {
      const matchedRule = (config?.messaging?.customRules || []).find(
        (r) => r.id === turn.matchedRuleId
      );
      if (matchedRule) {
        store?.clearAwaitingWilaya(event.channel, event.senderId);
        const replyText = turn.adaptedReply || turn.smartReply || "";
        const voiceScript = turn.adaptedVoiceScript || replyText;
        const actions = await dispatchPlanActions({
          intent: "custom_rule",
          rule: matchedRule,
          replyText,
          voiceScript,
        });
        store?.addConversationTurn(
          event.channel,
          event.senderId,
          agentName,
          replyText || `[Voice rule: ${matchedRule.name}]`
        );
        const record = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: event.text,
          product: matchedProduct?.name || null,
          matchedRule: matchedRule.name,
          contextSummary: turn.contextSummary || null,
          provider: turn.provider,
          action: "replied_custom_rule",
          reason: turn.reason || `Matched rule: ${matchedRule.name}`,
          results: actions,
        };
        store?.addLog(record);
        return record;
      }
    }

    if (turn.intent === "track_order") {
      const order =
        store?.findOrderForTracking?.({
          trackingNumber: turn.trackingNumber || "",
          senderId: event.senderId,
          channel: event.channel,
        }) || null;
      const trackingCode = turn.trackingNumber || order?.trackingNumber || "";
      let courierResult = null;
      if (trackingCode) {
        courierResult = await fetchCourierTracking({
          trackingNumber: trackingCode,
          order,
          config,
          envSettings,
          fetchFn,
        });
        if (order && courierResult?.ok && store?.updateOrder) {
          const nextOrderStatus =
            courierResult.statusKey === "delivered"
              ? "delivered"
              : courierResult.statusKey === "out_for_delivery"
              ? "out_for_delivery"
              : courierResult.statusKey === "shipped"
              ? "shipped"
              : courierResult.statusKey === "cancelled"
              ? "cancelled"
              : "confirmed";
          store.updateOrder(order.id, {
            status: nextOrderStatus,
            etaText: courierResult.etaText || order.etaText || "",
            courierTracking: courierResult,
          });
        }
      }
      const trackingCard =
        trackingCode || order
          ? buildTrackingCard({
              order,
              courierResult,
              trackingNumber: trackingCode,
              config,
            })
          : null;
      const replyText = trackingCard
        ? formatTrackingReplyMessage(trackingCard, config)
        : "مرحباً بك! لتتبع طلبيتك أرسل لنا رقم التتبع أو رقم الهاتف الخاص بالطلب (مثلاً #UC56831).";
      const actions = await dispatchPlanActions({
        intent: "track_order",
        replyText,
        voiceScript: replyText,
      });
      store?.addConversationTurn(event.channel, event.senderId, agentName, replyText);
      const record = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        provider: turn.provider,
        action: "replied_order_tracking",
        trackingNumber: trackingCard?.trackingNumber || trackingCode || null,
        reason: turn.reason || "Order tracking status lookup",
        results: actions,
      };
      store?.addLog(record);
      return record;
    }

    if (turn.intent === "send_delivery_tariff") {
      const wilaya =
        getWilayaByCode(turn.wilayaCode, config) ||
        findWilayaInText(event.text, { allowBareCode: awaitingWilaya, config });
      if (wilaya) {
        store?.clearAwaitingWilaya(event.channel, event.senderId);
        store?.setKnownWilaya(event.channel, event.senderId, wilaya);
        const replyText = formatWilayaReply(wilaya, config);
        const actions = await dispatchPlanActions({
          intent: "send_delivery_tariff",
          replyText,
          voiceScript: turn.adaptedVoiceScript || replyText,
        });
        store?.addConversationTurn(event.channel, event.senderId, agentName, replyText);
        const record = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: event.text,
          provider: turn.provider,
          action: "replied_delivery_tariff",
          reason: `Zone: ${wilaya.nameAr} (${wilaya.code})`,
          results: actions,
        };
        store?.addLog(record);
        return record;
      }
    }

    if (turn.intent === "ask_wilaya") {
      let gender =
        event.voiceDetectedGender === "male" || event.voiceDetectedGender === "female"
          ? event.voiceDetectedGender
          : null;
      if (!gender) {
        const profile = await fetchSenderProfile({
          channel: event.channel,
          senderId: event.senderId,
          envSettings,
          fetchFn,
        });
        gender = await detectSenderGender({
          text: event.text,
          profile,
          envSettings,
          fetchFn,
        });
      }
      const askText = formatAskWilayaPrompt(gender, config);
      store?.setAwaitingWilaya(event.channel, event.senderId);
      const actions = await dispatchPlanActions({
        intent: "ask_wilaya",
        replyText: askText,
        voiceScript: askText,
      });
      store?.addConversationTurn(event.channel, event.senderId, agentName, askText);
      const record = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        provider: turn.provider,
        action: "asked_delivery_wilaya",
        reason: `Delivery price asked without zone (gender=${gender})`,
        results: actions,
      };
      store?.addLog(record);
      return record;
    }

    if (turn.intent === "answer_smart" && turn.smartReply) {
      store?.clearAwaitingWilaya(event.channel, event.senderId);
      const actions = await dispatchPlanActions({
        intent: "answer_smart",
        replyText: turn.smartReply,
        voiceScript: turn.adaptedVoiceScript || turn.smartReply,
      });
      store?.addConversationTurn(event.channel, event.senderId, agentName, turn.smartReply);
      const record = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        provider: turn.provider,
        action: "answered_smart_faq",
        reason: turn.reason || "Smart FAQ / total answer",
        results: actions,
      };
      store?.addLog(record);
      return record;
    }

    if (turn.intent === "general_reply" && turn.generalReply) {
      const actions = await dispatchPlanActions({
        intent: "general_reply",
        replyText: turn.generalReply,
        voiceScript: turn.adaptedVoiceScript || turn.generalReply,
      });
      store?.addConversationTurn(event.channel, event.senderId, agentName, turn.generalReply);
      const record = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        provider: turn.provider,
        action: "replied_general_message",
        reason: turn.reason || "General message reply",
        results: actions,
      };
      store?.addLog(record);
      return record;
    }

    if (turn.intent === "send_voice_and_price") {
      if (alreadySentVoice) {
        const skipped = {
          channel: event.channel,
          senderId: event.senderId,
          incomingText: event.text,
          action: "ignored_sender_cooldown",
          reason: `Already replied to this client within ${cooldownMinutes} min`,
        };
        store?.addLog(skipped);
        return skipped;
      }

      const replyText = resolvePriceReplyForProduct(config, matchedProduct, {
        omitGreeting: alreadyGreeted,
      });
      const actions = await dispatchPlanActions({
        intent: "send_voice_and_price",
        replyText,
      });

      if (actions.some((a) => a.ok)) {
        store?.markSenderReplied(event.channel, event.senderId);
        store?.addConversationTurn(
          event.channel,
          event.senderId,
          agentName,
          `[Sent price reply (${matchedProduct?.name || "default"}): ${replyText}]`
        );
      }

      const record = {
        channel: event.channel,
        senderId: event.senderId,
        incomingText: event.text,
        isPriceInquiry: true,
        product: matchedProduct?.name || null,
        provider: turn.provider,
        reason: turn.reason,
        action: "replied_price_voice_and_text",
        results: actions,
      };
      store?.addLog(record);
      return record;
    }

    store?.clearAwaitingWilaya(event.channel, event.senderId);
    const ignored = {
      channel: event.channel,
      senderId: event.senderId,
      incomingText: event.text,
      isPriceInquiry: false,
      provider: turn.provider,
      reason: turn.reason,
      action: alreadySentVoice
        ? "ignored_sender_cooldown"
        : "ignored_not_price_inquiry",
      results: [],
    };
    store?.addLog(ignored);
    return ignored;
  };

  return store
    ? store.enqueueSenderTask(event.channel, event.senderId, run)
    : run();
}

export function extractCommentEvents(payload) {
  if (!payload || typeof payload !== "object") return [];
  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  const events = [];

  if (payload.object === "page") {
    for (const entry of entries) {
      const pageId = entry?.id ? String(entry.id) : "";
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field !== "feed" && change?.field !== "group_feed") continue;
        const val = change.value;
        if (!val || val.item !== "comment") continue;
        if (val.verb && val.verb !== "add") continue;

        const commentId = val.comment_id || val.id;
        const commenterId = val.from?.id || val.sender_id || "";
        const commenterName = val.from?.name || val.sender_name || "";
        const text =
          typeof val.message === "string"
            ? val.message
            : typeof val.text === "string"
            ? val.text
            : "";

        if (!commentId) continue;
        if (commenterId && pageId && String(commenterId) === pageId) continue;

        events.push({
          channel: "facebook",
          commentId: String(commentId),
          postId: val.post_id ? String(val.post_id) : "",
          parentId: val.parent_id ? String(val.parent_id) : "",
          senderId: commenterId ? String(commenterId) : "",
          senderName: commenterName,
          recipientId: pageId,
          text,
        });
      }
    }
  } else if (payload.object === "instagram") {
    for (const entry of entries) {
      const accountId = entry?.id ? String(entry.id) : "";
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field !== "comments" && change?.field !== "live_comments") continue;
        const val = change.value;
        if (!val) continue;

        const commentId = val.id || val.comment_id;
        const commenterId = val.from?.id || "";
        const commenterName = val.from?.username || val.from?.name || "";
        const text =
          typeof val.text === "string"
            ? val.text
            : typeof val.message === "string"
            ? val.message
            : "";

        if (!commentId) continue;
        if (commenterId && accountId && String(commenterId) === accountId) continue;

        events.push({
          channel: "instagram",
          commentId: String(commentId),
          postId: val.media?.id ? String(val.media.id) : "",
          parentId: val.parent_id ? String(val.parent_id) : "",
          senderId: commenterId ? String(commenterId) : "",
          senderName: commenterName,
          recipientId: accountId,
          text,
        });
      }
    }
  }

  return events;
}

export async function handleSingleCommentEvent({
  event,
  config,
  envSettings,
  voiceSource,
  audioDir = AUDIO_DIR,
  store,
  fetchFn = globalThis.fetch,
}) {
  const agentName = config?.brand?.agentName || "AY-MA";
  const messagingCfg = config?.messaging || {};
  const queueKey = event.senderId || `comment:${event.commentId}`;

  const run = async () => {
    if (config.enabled === false) {
      const skipped = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_agent_stopped",
        reason: `${agentName} is stopped/paused in the dashboard`,
      };
      store?.addLog(skipped);
      return skipped;
    }

    if (!config.channels?.[event.channel]) {
      const skipped = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_channel_disabled",
      };
      store?.addLog(skipped);
      return skipped;
    }

    if (messagingCfg.replyToComments === false) {
      const skipped = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_comments_disabled",
      };
      store?.addLog(skipped);
      return skipped;
    }

    if (store?.isBotSentCommentId(event.commentId)) {
      return {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_self_comment",
      };
    }

    const dedupKey = `comment:${event.commentId}`;
    if (store?.hasSeenMessage(dedupKey)) {
      return {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_duplicate_comment",
      };
    }
    store?.markMessageSeen(dedupKey);

    if (!event.text || !event.text.trim()) {
      const details = await fetchCommentDetails({
        channel: event.channel,
        commentId: event.commentId,
        envSettings,
        fetchFn,
      });
      if (details) {
        if (details.text) event.text = details.text;
        if (!event.senderId && details.senderId) event.senderId = details.senderId;
        if (!event.senderName && details.senderName) event.senderName = details.senderName;
      }
      if (
        event.senderId &&
        event.recipientId &&
        String(event.senderId) === String(event.recipientId)
      ) {
        return {
          channel: event.channel,
          commentId: event.commentId,
          senderId: event.senderId,
          incomingText: event.text,
          action: "ignored_self_comment",
        };
      }
      if (!event.text || !event.text.trim()) {
        return {
          channel: event.channel,
          commentId: event.commentId,
          senderId: event.senderId,
          incomingText: "",
          action: "ignored_empty_comment",
        };
      }
    }

    if (isOrderMessage(event.text, config)) {
      const skipped = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_order_message",
        reason: "Order/contact details in comment",
        results: [],
      };
      store?.addLog(skipped);
      return skipped;
    }

    const takeoverMinutes = Number(messagingCfg.humanTakeoverMinutes ?? 30);
    const takeoverMs =
      Number.isFinite(takeoverMinutes) && takeoverMinutes > 0
        ? takeoverMinutes * 60 * 1000
        : 0;
    if (
      event.senderId &&
      takeoverMs > 0 &&
      store?.isHumanTakeoverActive(event.channel, event.senderId, takeoverMs)
    ) {
      const skipped = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_human_takeover",
        reason: `Human store owner replied within ${takeoverMinutes} min`,
        results: [],
      };
      store?.addLog(skipped);
      return skipped;
    }

    const cooldownMinutes = Number(messagingCfg.replyCooldownMinutes ?? 1440);
    const cooldownMs =
      Number.isFinite(cooldownMinutes) && cooldownMinutes > 0
        ? cooldownMinutes * 60 * 1000
        : 0;
    const alreadySentVoice =
      event.senderId && cooldownMs > 0 && store
        ? store.hasRepliedToSender(event.channel, event.senderId, cooldownMs)
        : false;

    if (alreadySentVoice) {
      const skipped = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        action: "ignored_sender_cooldown",
        reason: `Already replied to this client within ${cooldownMinutes} min`,
      };
      store?.addLog(skipped);
      return skipped;
    }

    const turn = await analyzeConversationTurn({
      text: event.text,
      history: [],
      isFirstMessage: false,
      alreadySentVoice: false,
      awaitingWilaya: false,
      knownWilaya: null,
      config,
      envSettings,
      fetchFn,
    });

    if (turn.intent !== "send_voice_and_price") {
      const ignored = {
        channel: event.channel,
        commentId: event.commentId,
        senderId: event.senderId,
        incomingText: event.text,
        isPriceInquiry: false,
        provider: turn.provider,
        reason: turn.reason,
        action: "ignored_comment_not_price_inquiry",
        results: [],
      };
      store?.addLog(ignored);
      return ignored;
    }

    const matchedProduct =
      (config?.products || []).find((p) => p.id === turn.matchedProductId) ||
      matchProductInText(event.text, config) ||
      getDefaultProduct(config);

    const publicReplyText = interpolateTemplate(
      messagingCfg.commentReplyText?.trim() || "تم التواصل معك في الخاص",
      config,
      matchedProduct
    );
    const commentRes = await replyToComment({
      channel: event.channel,
      commentId: event.commentId,
      text: publicReplyText,
      envSettings,
      fetchFn,
    });
    if (commentRes.data?.id) {
      store?.markBotSentCommentId(commentRes.data.id);
    }

    const effectiveVoice = await resolveEffectiveVoiceForProduct({
      config,
      envSettings,
      staticVoiceSource: voiceSource,
      matchedProduct,
      audioDir,
      fetchFn,
    });
    const replyText = resolvePriceReplyForProduct(config, matchedProduct);

    const sendVoice = (recipient) =>
      sendAudioMessage({
        channel: event.channel,
        recipientId: event.senderId,
        recipient,
        accountId: event.recipientId,
        voiceSource: effectiveVoice,
        envSettings,
        fetchFn,
      });

    const sendWritten = async (recipient) => {
      if (!replyText.trim()) {
        return {
          ok: false,
          channel: event.channel,
          type: "text",
          error: "priceReplyText is empty",
        };
      }
      return sendTextMessage({
        channel: event.channel,
        recipientId: event.senderId,
        recipient,
        accountId: event.recipientId,
        text: replyText,
        envSettings,
        fetchFn,
      });
    };

    const dmActions = [];
    const commentRecipient = { comment_id: event.commentId };
    let resolvedUserId = event.senderId;
    const sendOrder = messagingCfg.sendOrder || "text_then_voice";

    if (sendOrder === "voice_only") {
      dmActions.push(await sendVoice(commentRecipient));
    } else if (sendOrder === "text_only") {
      dmActions.push(await sendWritten(commentRecipient));
    } else if (sendOrder === "voice_then_text") {
      const voiceRes = await sendVoice(commentRecipient);
      dmActions.push(voiceRes);
      if (voiceRes.data?.recipient_id) {
        resolvedUserId = String(voiceRes.data.recipient_id);
      }
      if (!voiceRes.ok) {
        const textFallback = await sendWritten(commentRecipient);
        dmActions.push(textFallback);
        if (textFallback.data?.recipient_id) {
          resolvedUserId = String(textFallback.data.recipient_id);
        }
      } else if (resolvedUserId) {
        dmActions.push(await sendWritten({ id: resolvedUserId }));
      }
    } else {
      const textRes = await sendWritten(commentRecipient);
      dmActions.push(textRes);
      if (textRes.data?.recipient_id) {
        resolvedUserId = String(textRes.data.recipient_id);
      }
      if (resolvedUserId) {
        dmActions.push(await sendVoice({ id: resolvedUserId }));
      }
    }

    for (const res of dmActions) {
      if (res.data?.message_id) store?.markBotSentMessageId(res.data.message_id);
      if (res.data?.recipient_id && !resolvedUserId) {
        resolvedUserId = String(res.data.recipient_id);
      }
    }

    if (dmActions.some((a) => a.ok)) {
      if (event.senderId) store?.markSenderReplied(event.channel, event.senderId);
      if (resolvedUserId && resolvedUserId !== event.senderId) {
        store?.markSenderReplied(event.channel, resolvedUserId);
      }
      if (resolvedUserId) {
        store?.addConversationTurn(
          event.channel,
          resolvedUserId,
          agentName,
          `[Comment reply + DM voice note & price text: ${replyText}]`
        );
      }
    }

    const record = {
      channel: event.channel,
      commentId: event.commentId,
      senderId: event.senderId || resolvedUserId,
      senderName: event.senderName,
      incomingText: event.text,
      isPriceInquiry: true,
      product: matchedProduct?.name || null,
      provider: turn.provider,
      reason: turn.reason,
      action: "replied_comment_and_dm",
      results: [commentRes, ...dmActions],
    };
    store?.addLog(record);
    return record;
  };

  return store
    ? store.enqueueSenderTask(event.channel, queueKey, run)
    : run();
}

export async function processWebhookPayload({
  payload,
  config,
  envSettings,
  voiceSource,
  audioDir = AUDIO_DIR,
  store,
  fetchFn = globalThis.fetch,
}) {
  for (const { channel, customerId, messageId, text } of extractEchoMessages(payload)) {
    if (!store?.isBotSentMessageId(messageId)) {
      store?.markSenderSeen(channel, customerId);
      store?.addConversationTurn(channel, customerId, "store_owner", text);
      store?.markHumanTakeover(channel, customerId);
      if (isStoreOrderPromptEcho(text)) {
        store?.clearAwaitingWilaya(channel, customerId);
        store?.markOrderInProgress(channel, customerId);
      }
    }
  }

  const events = extractMessagingEvents(payload);
  const commentEvents = extractCommentEvents(payload);

  if (
    events.length === 0 &&
    commentEvents.length === 0 &&
    (payload?.object === "instagram" || payload?.object === "page")
  ) {
    const changeSummary = (Array.isArray(payload.entry) ? payload.entry : [])
      .flatMap((e) => (Array.isArray(e.changes) ? e.changes : []))
      .map((c) => {
        const v = c?.value || {};
        return [c?.field, v.item, v.verb].filter(Boolean).join(":");
      })
      .filter(Boolean);
    store?.addLog({
      channel: payload.object === "page" ? "facebook" : "instagram",
      action: "ignored_webhook_no_text_message",
      reason: changeSummary.length
        ? `Webhook fields (${changeSummary.join(", ")}) had no actionable text/comment`
        : "Echo, read receipt, non-text attachment, or unsupported webhook field",
    });
  }

  const outcomes = [];
  for (const event of events) {
    const result = await handleSingleEvent({
      event,
      config,
      envSettings,
      voiceSource,
      audioDir,
      store,
      fetchFn,
    });
    outcomes.push(result);
  }
  for (const commentEvent of commentEvents) {
    const result = await handleSingleCommentEvent({
      event: commentEvent,
      config,
      envSettings,
      voiceSource,
      audioDir,
      store,
      fetchFn,
    });
    outcomes.push(result);
  }
  return outcomes;
}
