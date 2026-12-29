import fs from "node:fs";
import path from "node:path";
import { queueStateSave } from "./db.js";

export class ActivityStore {
  constructor({
    maxLogs = 200,
    maxOrders = 500,
    dedupTtlMs = 10 * 60 * 1000,
    ordersPath = null,
    logsPath = null,
  } = {}) {
    this.maxLogs = maxLogs;
    this.maxOrders = maxOrders;
    this.dedupTtlMs = dedupTtlMs;
    this.ordersPath = ordersPath;
    this.logsPath = logsPath;

    this.logs = this._loadJsonArray(logsPath);
    this.orders = this._loadJsonArray(ordersPath);
    this.seenMessageIds = new Map();
    this.repliedSenders = new Map();
    this.awaitingWilayaSenders = new Map();
    this.orderInProgressSenders = new Map();
    this.knownWilayas = new Map();
    this.seenSenders = new Set();
    this.conversationHistory = new Map();
    this.humanTakeoverSenders = new Map();
    this.botSentMessageIds = new Set();
    this.botSentCommentIds = new Set();
    this.senderQueues = new Map();
    this.voiceUnclearCounts = new Map();
  }

  _loadJsonArray(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _saveJsonArray(filePath, arr) {
    if (!filePath) return;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(arr, null, 2) + "\n", "utf8");
      queueStateSave(filePath, arr);
    } catch {
      // Non-fatal persistence fallback
    }
  }

  hasSeenMessage(mid, now = Date.now()) {
    if (!mid) return false;
    this._pruneSeen(now);
    return this.seenMessageIds.has(mid);
  }

  markMessageSeen(mid, now = Date.now()) {
    if (!mid) return;
    this._pruneSeen(now);
    this.seenMessageIds.set(mid, now);
  }

  _pruneSeen(now) {
    for (const [id, ts] of this.seenMessageIds.entries()) {
      if (now - ts > this.dedupTtlMs) {
        this.seenMessageIds.delete(id);
      }
    }
  }

  _senderKey(channel, senderId) {
    return `${channel}:${senderId}`;
  }

  hasSeenSender(channel, senderId) {
    if (!channel || !senderId) return false;
    return this.seenSenders.has(this._senderKey(channel, senderId));
  }

  markSenderSeen(channel, senderId) {
    if (!channel || !senderId) return;
    this.seenSenders.add(this._senderKey(channel, senderId));
  }

  markBotSentMessageId(mid) {
    if (!mid) return;
    this.botSentMessageIds.add(mid);
    if (this.botSentMessageIds.size > 500) {
      const first = this.botSentMessageIds.values().next().value;
      this.botSentMessageIds.delete(first);
    }
  }

  isBotSentMessageId(mid) {
    if (!mid) return false;
    return this.botSentMessageIds.has(mid);
  }

  markBotSentCommentId(commentId) {
    if (!commentId) return;
    this.botSentCommentIds.add(String(commentId));
    if (this.botSentCommentIds.size > 500) {
      const first = this.botSentCommentIds.values().next().value;
      this.botSentCommentIds.delete(first);
    }
  }

  isBotSentCommentId(commentId) {
    if (!commentId) return false;
    return this.botSentCommentIds.has(String(commentId));
  }

  addConversationTurn(channel, senderId, role, text) {
    if (!channel || !senderId || !text) return;
    const key = this._senderKey(channel, senderId);
    const list = this.conversationHistory.get(key) || [];
    list.push({ role, text: String(text).slice(0, 500), ts: Date.now() });
    if (list.length > 10) {
      list.splice(0, list.length - 10);
    }
    this.conversationHistory.set(key, list);
  }

  getConversationHistory(channel, senderId) {
    if (!channel || !senderId) return [];
    return this.conversationHistory.get(this._senderKey(channel, senderId)) || [];
  }

  clearConversation(channel, senderId) {
    if (!channel || !senderId) return;
    const key = this._senderKey(channel, senderId);
    this.conversationHistory.delete(key);
    this.awaitingWilayaSenders.delete(key);
    this.knownWilayas.delete(key);
    this.repliedSenders.delete(key);
    this.orderInProgressSenders.delete(key);
    this.humanTakeoverSenders.delete(key);
    this.voiceUnclearCounts.delete(key);
  }

  getVoiceUnclearCount(channel, senderId) {
    if (!channel || !senderId) return 0;
    return Number(this.voiceUnclearCounts.get(this._senderKey(channel, senderId)) || 0);
  }

  incrementVoiceUnclearCount(channel, senderId) {
    if (!channel || !senderId) return 0;
    const key = this._senderKey(channel, senderId);
    const next = Number(this.voiceUnclearCounts.get(key) || 0) + 1;
    this.voiceUnclearCounts.set(key, next);
    return next;
  }

  resetVoiceUnclearCount(channel, senderId) {
    if (!channel || !senderId) return;
    this.voiceUnclearCounts.delete(this._senderKey(channel, senderId));
  }

  setKnownWilaya(channel, senderId, wilaya) {
    if (!channel || !senderId || !wilaya) return;
    this.knownWilayas.set(this._senderKey(channel, senderId), wilaya);
  }

  getKnownWilaya(channel, senderId) {
    if (!channel || !senderId) return null;
    return this.knownWilayas.get(this._senderKey(channel, senderId)) || null;
  }

  setAwaitingWilaya(channel, senderId, now = Date.now()) {
    if (!channel || !senderId) return;
    this.awaitingWilayaSenders.set(this._senderKey(channel, senderId), now);
  }

  isAwaitingWilaya(
    channel,
    senderId,
    ttlMs = 30 * 60 * 1000,
    now = Date.now()
  ) {
    if (!channel || !senderId) return false;
    const key = this._senderKey(channel, senderId);
    const ts = this.awaitingWilayaSenders.get(key);
    if (!ts) return false;
    if (now - ts >= ttlMs) {
      this.awaitingWilayaSenders.delete(key);
      return false;
    }
    return true;
  }

  clearAwaitingWilaya(channel, senderId) {
    if (!channel || !senderId) return;
    this.awaitingWilayaSenders.delete(this._senderKey(channel, senderId));
  }

  markOrderInProgress(channel, senderId, now = Date.now()) {
    if (!channel || !senderId) return;
    this.orderInProgressSenders.set(this._senderKey(channel, senderId), now);
  }

  isOrderInProgress(
    channel,
    senderId,
    ttlMs = 60 * 60 * 1000,
    now = Date.now()
  ) {
    if (!channel || !senderId) return false;
    const key = this._senderKey(channel, senderId);
    const ts = this.orderInProgressSenders.get(key);
    if (!ts) return false;
    if (now - ts >= ttlMs) {
      this.orderInProgressSenders.delete(key);
      return false;
    }
    return true;
  }

  clearOrderInProgress(channel, senderId) {
    if (!channel || !senderId) return;
    this.orderInProgressSenders.delete(this._senderKey(channel, senderId));
  }

  hasRepliedToSender(channel, senderId, cooldownMs, now = Date.now()) {
    if (!channel || !senderId || !cooldownMs || cooldownMs <= 0) return false;
    const key = this._senderKey(channel, senderId);
    const repliedAt = this.repliedSenders.get(key);
    if (!repliedAt) return false;
    if (now - repliedAt >= cooldownMs) {
      this.repliedSenders.delete(key);
      return false;
    }
    return true;
  }

  markSenderReplied(channel, senderId, now = Date.now()) {
    if (!channel || !senderId) return;
    this.repliedSenders.set(this._senderKey(channel, senderId), now);
  }

  enqueueSenderTask(channel, senderId, fn) {
    if (!channel || !senderId) return fn();
    const key = this._senderKey(channel, senderId);
    const prev = this.senderQueues.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(() => fn());
    const cleanup = next.finally(() => {
      if (this.senderQueues.get(key) === cleanup) {
        this.senderQueues.delete(key);
      }
    });
    this.senderQueues.set(key, cleanup);
    return next;
  }

  markHumanTakeover(channel, senderId, now = Date.now()) {
    if (!channel || !senderId) return;
    this.humanTakeoverSenders.set(this._senderKey(channel, senderId), now);
  }

  isHumanTakeoverActive(
    channel,
    senderId,
    ttlMs = 30 * 60 * 1000,
    now = Date.now()
  ) {
    if (!channel || !senderId || !ttlMs || ttlMs <= 0) return false;
    const key = this._senderKey(channel, senderId);
    const ts = this.humanTakeoverSenders.get(key);
    if (!ts) return false;
    if (now - ts >= ttlMs) {
      this.humanTakeoverSenders.delete(key);
      return false;
    }
    return true;
  }

  clearHumanTakeover(channel, senderId) {
    if (!channel || !senderId) return;
    this.humanTakeoverSenders.delete(this._senderKey(channel, senderId));
  }

  addOrder(order) {
    const now = new Date().toISOString();
    const status = order?.status || "new";
    const stageTimestamps = {
      ...(order?.stageTimestamps || {}),
    };
    if (
      ["confirmed", "shipped", "out_for_delivery", "delivered"].includes(status) &&
      !stageTimestamps.confirmed
    ) {
      stageTimestamps.confirmed = now;
    }
    if (
      ["shipped", "out_for_delivery", "delivered"].includes(status) &&
      !stageTimestamps.shipped
    ) {
      stageTimestamps.shipped = now;
    }
    if (
      ["out_for_delivery", "delivered"].includes(status) &&
      !stageTimestamps.out_for_delivery
    ) {
      stageTimestamps.out_for_delivery = now;
    }
    if (status === "delivered" && !stageTimestamps.delivered) {
      stageTimestamps.delivered = now;
    }
    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: now,
      status,
      trackingNumber: "",
      ...order,
      stageTimestamps,
    };
    this.orders.unshift(record);
    if (this.orders.length > this.maxOrders) {
      this.orders.length = this.maxOrders;
    }
    this._saveJsonArray(this.ordersPath, this.orders);
    return record;
  }

  getOrders() {
    return this.orders;
  }

  _stampStage(prevOrder, nextStatus) {
    const now = new Date().toISOString();
    const ts = { ...(prevOrder?.stageTimestamps || {}) };
    if (
      !ts.confirmed &&
      ["confirmed", "shipped", "out_for_delivery", "delivered"].includes(nextStatus)
    ) {
      ts.confirmed = now;
    }
    if (
      !ts.shipped &&
      ["shipped", "out_for_delivery", "delivered"].includes(nextStatus)
    ) {
      ts.shipped = now;
    }
    if (
      !ts.out_for_delivery &&
      ["out_for_delivery", "delivered"].includes(nextStatus)
    ) {
      ts.out_for_delivery = now;
    }
    if (!ts.delivered && nextStatus === "delivered") {
      ts.delivered = now;
    }
    return ts;
  }

  updateOrderStatus(id, status) {
    const allowed = new Set([
      "new",
      "confirmed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ]);
    if (!allowed.has(status)) return null;
    const idx = this.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    const stageTimestamps = this._stampStage(this.orders[idx], status);
    this.orders[idx] = { ...this.orders[idx], status, stageTimestamps };
    this._saveJsonArray(this.ordersPath, this.orders);
    return this.orders[idx];
  }

  updateOrder(id, patch = {}) {
    const idx = this.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    const current = this.orders[idx];
    const allowed = new Set([
      "new",
      "confirmed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ]);
    const nextStatus =
      patch.status && allowed.has(patch.status) ? patch.status : current.status;
    const stageTimestamps = {
      ...this._stampStage(current, nextStatus),
      ...(patch.stageTimestamps && typeof patch.stageTimestamps === "object"
        ? patch.stageTimestamps
        : {}),
    };
    this.orders[idx] = {
      ...current,
      ...patch,
      id: current.id,
      timestamp: current.timestamp,
      status: nextStatus,
      stageTimestamps,
    };
    this._saveJsonArray(this.ordersPath, this.orders);
    return this.orders[idx];
  }

  findOrderForTracking({
    trackingNumber = "",
    phone = "",
    senderId = "",
    channel = "",
  } = {}) {
    const cleanCode = String(trackingNumber || "")
      .trim()
      .replace(/^#/, "")
      .toLowerCase();
    if (cleanCode) {
      const byCode = this.orders.find(
        (o) =>
          String(o.trackingNumber || "")
            .trim()
            .replace(/^#/, "")
            .toLowerCase() === cleanCode
      );
      if (byCode) return byCode;
    }
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    if (cleanPhone.length >= 6) {
      const byPhone = this.orders.find(
        (o) => String(o.phone || "").replace(/\D/g, "") === cleanPhone
      );
      if (byPhone) return byPhone;
    }
    if (senderId && senderId !== "simulator") {
      const bySender = this.orders.find(
        (o) => o.senderId === senderId && (!channel || o.channel === channel)
      );
      if (bySender) return bySender;
    }
    if (senderId === "simulator") {
      const simTracked = this.orders.find(
        (o) =>
          (o.senderId === "simulator" || o.channel === "simulator") &&
          o.trackingNumber
      );
      if (simTracked) return simTracked;
    }
    return null;
  }

  deleteOrder(id) {
    const before = this.orders.length;
    this.orders = this.orders.filter((o) => o.id !== id);
    if (this.orders.length !== before) {
      this._saveJsonArray(this.ordersPath, this.orders);
      return true;
    }
    return false;
  }

  addLog(entry) {
    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.logs.unshift(record);
    if (this.logs.length > this.maxLogs) {
      this.logs.length = this.maxLogs;
    }
    this._saveJsonArray(this.logsPath, this.logs);
    return record;
  }

  getLogs() {
    return this.logs;
  }

  clearLogs() {
    this.logs = [];
    this._saveJsonArray(this.logsPath, this.logs);
  }

  getStats() {
    const logs = this.logs;
    let priceReplies = 0;
    let deliveryReplies = 0;
    let commentReplies = 0;
    let smartFaqReplies = 0;
    let facebookEvents = 0;
    let instagramEvents = 0;

    for (const l of logs) {
      if (l.channel === "facebook") facebookEvents++;
      if (l.channel === "instagram") instagramEvents++;
      if (l.action === "replied_price_voice_and_text" || l.action === "simulated_price_reply") {
        priceReplies++;
      } else if (
        l.action === "replied_delivery_tariff" ||
        l.action === "simulated_delivery_tariff"
      ) {
        deliveryReplies++;
      } else if (l.action === "replied_comment_and_dm") {
        commentReplies++;
      } else if (l.action === "answered_smart_faq" || l.action === "simulated_smart_faq") {
        smartFaqReplies++;
      }
    }

    return {
      totalLogs: logs.length,
      totalOrders: this.orders.length,
      newOrders: this.orders.filter((o) => (o.status || "new") === "new").length,
      priceReplies,
      deliveryReplies,
      commentReplies,
      smartFaqReplies,
      facebookEvents,
      instagramEvents,
    };
  }
}
