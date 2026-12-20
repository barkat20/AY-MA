export const COURIER_PRESETS = {
  dhd_ecotrack: {
    id: "dhd_ecotrack",
    label: "DHD Livraison / Ecotrack",
    baseUrl: "https://platform.dhd-dz.com",
    trackingUrlTemplate: "{baseUrl}/api/v1/get/orders?tracking={tracking}",
    testPath: "/api/v1/get/wilayas",
    needsApiId: false,
  },
  yalidine: {
    id: "yalidine",
    label: "Yalidine Express",
    baseUrl: "https://api.yalidine.app",
    trackingUrlTemplate: "{baseUrl}/v1/parcels/{tracking}",
    testPath: "/v1/wilayas/",
    needsApiId: true,
  },
  zr_express: {
    id: "zr_express",
    label: "ZR Express (ProColis)",
    baseUrl: "https://procolis.com",
    trackingUrlTemplate: "{baseUrl}/api_v1/lire",
    testPath: "/api_v1/token",
    needsApiId: true,
  },
  maystro: {
    id: "maystro",
    label: "Maystro Delivery",
    baseUrl: "https://backend.maystro-delivery.com",
    trackingUrlTemplate: "{baseUrl}/api/stores/orders/?id={tracking}",
    testPath: "/api/stores/orders/",
    needsApiId: false,
  },
  custom: {
    id: "custom",
    label: "Custom Courier API (REST)",
    baseUrl: "",
    trackingUrlTemplate: "",
    testPath: "",
    needsApiId: false,
  },
};

export function extractTrackingNumber(text) {
  if (!text || typeof text !== "string") return null;
  const hashMatch = text.match(/#([A-Za-z0-9][A-Za-z0-9_-]{3,24})\b/);
  if (hashMatch) return `#${hashMatch[1]}`;

  const labeledMatch = text.match(
    /(?:tracking|track|suivi|colis|commande|order|code|رقم\s*التتبع|التتبع|الطلب(?:ية)?)\s*(?:no\.?|num[eé]ro|#|id|:)?\s*([A-Za-z]{1,5}[-_]?\d{3,16}|[A-Za-z0-9-]{5,24})/i
  );
  if (labeledMatch && /\d/.test(labeledMatch[1])) {
    return labeledMatch[1];
  }

  const standaloneCode = text.trim().match(/^(?:#)?([A-Za-z]{2,5}[-_]?\d{4,14})$/);
  if (standaloneCode) return text.trim();

  return null;
}

const TRACKING_INQUIRY_PATTERNS = [
  /\b(where\s+is\s+my\s+order|track\s+(?:my\s+)?order|order\s+status|tracking\s+(?:number|code|info)|shipping\s+status|when\s+will\s+it\s+arrive|delivery\s+status)\b/i,
  /\b(o[uù]\s+est\s+ma\s+commande|suivi\s+(?:de\s+)?(?:commande|colis)?|mon\s+colis|ma\s+commande\s+est\s+o[uù]|quand\s+(?:va|sera)\s+arriver|statut\s+(?:de\s+)?(?:commande|livraison))\b/i,
  /(وين\s*وصل(?:ت)?\s*(?:الطلبية|طلبيتي|لا?كوموند|الكولية)?|وين\s*راه(?:ي|و)?\s*(?:الطلب|الطلبية|الكولي|الكولية|لا?كوموند)|وصلت\s*الطلبية|مازال\s*ما\s*وصلتش|تتبع\s*(?:الطلب|الطلبية|الشحنة)?|حالة\s*(?:الطلب|الطلبية|التوصيل)|رقم\s*التتبع|امتى\s*توصل|وقتاش\s*توصل|تأخر(?:ت)?\s*الطلبية)/i,
  /\b(win\s*waslat|win\s*rahi\s*(?:la\s*)?commande|win\s*raho\s*colis|suivi\s*t[ea]3|wa9tach\s*twsal)\b/i,
];

export function isOrderTrackingInquiry(text) {
  if (!text || typeof text !== "string") return false;
  if (TRACKING_INQUIRY_PATTERNS.some((re) => re.test(text))) {
    return true;
  }
  if (extractTrackingNumber(text)) {
    return true;
  }
  return false;
}

export function mapCourierRawStatus(rawStatus) {
  const s = String(rawStatus || "").trim().toLowerCase();
  if (!s) return "confirmed";

  if (
    /(annul|cancel|retour|return|echou|echec|failed|refus|ملغ|مرتجع|رجع)/i.test(
      s
    )
  ) {
    return "cancelled";
  }
  if (/(deliv|livr[eé]|completed|recu|re[çc]u|تم\s*التوصيل|وصلت|مستلم)/i.test(s)) {
    return "delivered";
  }
  if (
    /(out[_\s-]*for[_\s-]*deliv|sorti|en[_\s-]*livraison|affect[eé]|en\s*cours\s*de\s*livraison|livreur|vers\s*client|مع\s*الموزع|خرج\s*للتوصيل|قيد\s*التسليم)/i.test(
      s
    )
  ) {
    return "out_for_delivery";
  }
  if (
    /(ship|exped|in[_\s-]*transit|transit|en\s*route|pr[eê]t|dispatched|vers[_\s-]*wilaya|center|hub|tri|ramass|pickup|تم\s*الشحن|في\s*الطريق|مشحون)/i.test(
      s
    )
  ) {
    return "shipped";
  }
  if (/(confirm|valid|accept|new|nouveau|en\s*pr[eé]paration|مؤكد|جديد)/i.test(s)) {
    return "confirmed";
  }
  return "shipped";
}

function formatStageTimestamp(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShortTime(ts) {
  const d = ts ? new Date(ts) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatFetchError(err, fallback = "Courier network request failed") {
  if (!err) return fallback;
  const causeMsg = err.cause?.message || err.cause?.code || "";
  const base = err.message || fallback;
  return causeMsg && !base.includes(causeMsg) ? `${base} (${causeMsg})` : base;
}

function appendEcotrackTokenIfMissing(url, provider, token) {
  if (provider !== "dhd_ecotrack" || !token) return url;
  if (/[?&]api_token=/.test(url)) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}api_token=${encodeURIComponent(token)}`;
}

function resolveCourierConfig(config = {}, envSettings = {}) {
  const cfgCourier = config?.integrations?.courierApi || {};
  const envCourier = envSettings?.courierApi || {};
  const provider =
    cfgCourier.provider || envCourier.provider || "dhd_ecotrack";
  const preset = COURIER_PRESETS[provider] || COURIER_PRESETS.custom;
  const baseUrl = String(
    cfgCourier.baseUrl || envCourier.baseUrl || preset.baseUrl || ""
  )
    .trim()
    .replace(/^https?:\/\/app\.dhd-dz\.com/i, "https://platform.dhd-dz.com")
    .replace(/\/+$/, "");
  const trackingUrlTemplate = String(
    cfgCourier.trackingUrlTemplate ||
      envCourier.trackingUrlTemplate ||
      preset.trackingUrlTemplate ||
      ""
  ).trim();
  return {
    enabled: Boolean(cfgCourier.enabled ?? envCourier.enabled),
    provider,
    courierName:
      String(
        cfgCourier.courierName ||
          envCourier.courierName ||
          config?.delivery?.courierName ||
          preset.label
      ).trim() || "Delivery Courier",
    baseUrl,
    trackingUrlTemplate,
    apiId: String(cfgCourier.apiId || envCourier.apiId || "").trim(),
    apiToken: String(cfgCourier.apiToken || envCourier.apiToken || "").trim(),
    autoNotifyCustomer: cfgCourier.autoNotifyCustomer !== false,
    preset,
  };
}

function cleanTrackingCodeForApi(trackingNumber) {
  return String(trackingNumber || "")
    .trim()
    .replace(/^#/, "");
}

function extractFirstPayloadRecord(json) {
  if (!json || typeof json !== "object") return null;
  if (Array.isArray(json.data) && json.data.length > 0) return json.data[0];
  if (json.data && typeof json.data === "object" && !Array.isArray(json.data)) {
    return json.data;
  }
  if (Array.isArray(json.Colis) && json.Colis.length > 0) return json.Colis[0];
  if (Array.isArray(json.results) && json.results.length > 0) return json.results[0];
  if (Array.isArray(json.orders) && json.orders.length > 0) return json.orders[0];
  if (Array.isArray(json) && json.length > 0) return json[0];
  return json;
}

export async function fetchCourierTracking({
  trackingNumber,
  order = null,
  config = {},
  envSettings = {},
  fetchFn = fetch,
}) {
  const courier = resolveCourierConfig(config, envSettings);
  const code = cleanTrackingCodeForApi(
    trackingNumber || order?.trackingNumber || ""
  );

  if (!code) {
    return {
      ok: false,
      source: "local_order",
      statusKey: mapCourierRawStatus(order?.status || "confirmed"),
      rawStatus: order?.status || "confirmed",
      courierName: courier.courierName,
      error: "No tracking number provided",
    };
  }

  const canCallRemote =
    Boolean(courier.trackingUrlTemplate) &&
    (courier.enabled || Boolean(courier.apiToken));

  if (!canCallRemote) {
    const fallbackStatus = mapCourierRawStatus(
      order?.courierTracking?.statusKey || order?.status || "confirmed"
    );
    return {
      ok: false,
      source: "local_order",
      statusKey: fallbackStatus,
      rawStatus: order?.courierTracking?.rawStatus || order?.status || fallbackStatus,
      courierName: courier.courierName,
      etaText: order?.courierTracking?.etaText || order?.etaText || "",
      updatedAt: order?.courierTracking?.updatedAt || order?.timestamp || new Date().toISOString(),
      error: courier.trackingUrlTemplate
        ? "Courier API token not configured — using local order state"
        : "Courier tracking endpoint not configured — using local order state",
    };
  }

  let resolvedUrl = courier.trackingUrlTemplate
    .replaceAll("{baseUrl}", courier.baseUrl)
    .replaceAll("{tracking}", encodeURIComponent(code))
    .replaceAll("{trackingNumber}", encodeURIComponent(code))
    .replaceAll("{apiId}", encodeURIComponent(courier.apiId))
    .replaceAll("{apiToken}", encodeURIComponent(courier.apiToken));
  resolvedUrl = appendEcotrackTokenIfMissing(resolvedUrl, courier.provider, courier.apiToken);

  try {
    const headers = { Accept: "application/json" };
    let method = "GET";
    let body = undefined;

    if (courier.provider === "yalidine") {
      if (courier.apiId) headers["X-API-ID"] = courier.apiId;
      if (courier.apiToken) headers["X-API-TOKEN"] = courier.apiToken;
    } else if (courier.provider === "zr_express") {
      method = "POST";
      headers["Content-Type"] = "application/json";
      body = JSON.stringify({
        token: courier.apiToken,
        key: courier.apiId,
        Colis: [{ Tracking: code }],
      });
    } else if (courier.provider === "maystro") {
      if (courier.apiToken) {
        headers.Authorization = courier.apiToken.startsWith("Token ")
          ? courier.apiToken
          : `Token ${courier.apiToken}`;
      }
    } else {
      if (courier.apiToken) {
        headers.Authorization = courier.apiToken.startsWith("Bearer ")
          ? courier.apiToken
          : `Bearer ${courier.apiToken}`;
        headers["x-api-key"] = courier.apiToken;
      }
      if (courier.apiId) {
        headers["x-api-id"] = courier.apiId;
      }
    }

    const res = await fetchFn(resolvedUrl, { method, headers, body });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      return {
        ok: false,
        source: "courier_api_error",
        statusKey: mapCourierRawStatus(order?.status || "confirmed"),
        rawStatus: order?.status || "confirmed",
        courierName: courier.courierName,
        error:
          json?.message ||
          json?.error ||
          `Courier API HTTP ${res.status}`,
      };
    }

    const rec = extractFirstPayloadRecord(json) || {};
    const rawStatus =
      rec.Situation ||
      rec.last_status ||
      rec.status_label ||
      rec.status ||
      rec.etat ||
      rec.state ||
      rec.delivery_status ||
      rec.statut ||
      order?.status ||
      "shipped";

    const statusKey = mapCourierRawStatus(rawStatus);
    const updatedAt =
      rec.date_last_status ||
      rec.updated_at ||
      rec.last_status_date ||
      rec.Date_H ||
      rec.timestamp ||
      new Date().toISOString();

    const locationNote =
      rec.stop_desk_name ||
      rec.current_wilaya_name ||
      rec.center_name ||
      rec.to_wilaya_name ||
      rec.wilaya ||
      "";
    const courierNote =
      rec.note ||
      rec.last_status_detail ||
      rec.eta ||
      rec.estimated_delivery ||
      "";

    const etaText =
      courierNote ||
      (statusKey === "delivered"
        ? "Your package has been delivered."
        : statusKey === "out_for_delivery"
        ? `Your order is out for delivery${locationNote ? ` (${locationNote})` : ""}!`
        : statusKey === "shipped"
        ? `In transit${locationNote ? ` toward ${locationNote}` : ""} with ${courier.courierName}.`
        : "Your order is confirmed and being prepared for dispatch.");

    return {
      ok: true,
      source: "courier_api",
      trackingNumber: trackingNumber || code,
      courierName: courier.courierName,
      statusKey,
      rawStatus: String(rawStatus),
      etaText,
      locationNote,
      updatedAt,
      rawRecord: rec,
    };
  } catch (err) {
    return {
      ok: false,
      source: "courier_api_error",
      statusKey: mapCourierRawStatus(order?.status || "confirmed"),
      rawStatus: order?.status || "confirmed",
      courierName: courier.courierName,
      error: formatFetchError(err, "Failed to reach Courier API"),
    };
  }
}

export async function testCourierConnection({
  config = {},
  envSettings = {},
  fetchFn = fetch,
}) {
  const courier = resolveCourierConfig(config, envSettings);
  if (!courier.baseUrl && !courier.trackingUrlTemplate) {
    return { ok: false, error: "Courier Base URL or Tracking Endpoint is empty" };
  }
  if (!courier.apiToken && courier.provider !== "custom") {
    return { ok: false, error: "Courier API Token / Key is empty" };
  }

  let testUrl = courier.preset?.testPath
    ? `${courier.baseUrl}${courier.preset.testPath}`
    : courier.trackingUrlTemplate
        .replaceAll("{baseUrl}", courier.baseUrl)
        .replaceAll("{tracking}", "TEST-0001")
        .replaceAll("{trackingNumber}", "TEST-0001")
        .replaceAll("{apiId}", encodeURIComponent(courier.apiId))
        .replaceAll("{apiToken}", encodeURIComponent(courier.apiToken));
  testUrl = appendEcotrackTokenIfMissing(testUrl, courier.provider, courier.apiToken);

  const headers = { Accept: "application/json" };
  let method = "GET";
  let body = undefined;

  if (courier.provider === "yalidine") {
    if (courier.apiId) headers["X-API-ID"] = courier.apiId;
    if (courier.apiToken) headers["X-API-TOKEN"] = courier.apiToken;
  } else if (courier.provider === "zr_express") {
    method = "POST";
    headers["Content-Type"] = "application/json";
    testUrl = `${courier.baseUrl}${courier.preset.testPath || "/api_v1/token"}`;
    body = JSON.stringify({ token: courier.apiToken, key: courier.apiId });
  } else if (courier.provider === "maystro") {
    if (courier.apiToken) {
      headers.Authorization = courier.apiToken.startsWith("Token ")
        ? courier.apiToken
        : `Token ${courier.apiToken}`;
    }
  } else {
    if (courier.apiToken) {
      headers.Authorization = courier.apiToken.startsWith("Bearer ")
        ? courier.apiToken
        : `Bearer ${courier.apiToken}`;
      headers["x-api-key"] = courier.apiToken;
    }
    if (courier.apiId) headers["x-api-id"] = courier.apiId;
  }

  try {
    const res = await fetchFn(testUrl, { method, headers, body });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.message || json?.error || `HTTP ${res.status} from ${courier.courierName}`,
      };
    }
    return {
      ok: true,
      courierName: courier.courierName,
      provider: courier.provider,
      message: `Connected to ${courier.courierName}`,
    };
  } catch (err) {
    return { ok: false, error: formatFetchError(err, "Courier network request failed") };
  }
}

export function buildTrackingCard({
  order = null,
  courierResult = null,
  trackingNumber = "",
  config = {},
}) {
  const products = Array.isArray(config?.products) ? config.products : [];
  const defaultProd = products.find((p) => p.isDefault) || products[0] || {};
  const matchedProd =
    products.find((p) => p.id && p.id === order?.productId) ||
    products.find(
      (p) =>
        p.name &&
        order?.productName &&
        p.name.toLowerCase() === order.productName.toLowerCase()
    ) ||
    defaultProd;

  const statusKey =
    courierResult?.statusKey ||
    order?.courierTracking?.statusKey ||
    mapCourierRawStatus(order?.status || "confirmed");

  const code =
    trackingNumber ||
    order?.trackingNumber ||
    courierResult?.trackingNumber ||
    (order?.id ? `#AY${String(order.id).slice(-5)}` : "#AY1001");

  const normalizedCode = code.startsWith("#") ? code : `#${code}`;
  const courierName =
    courierResult?.courierName ||
    config?.integrations?.courierApi?.courierName ||
    config?.delivery?.courierName ||
    "Delivery Courier";

  const stageMeta = {
    confirmed: {
      title: "Order Confirmed",
      subtitle: "Your order is confirmed and being prepared.",
      activeIdx: 0,
    },
    shipped: {
      title: "In Transit",
      subtitle: "Your order is on the way.",
      activeIdx: 1,
    },
    out_for_delivery: {
      title: "In Transit",
      subtitle: "Your order is on the way.",
      activeIdx: 2,
    },
    delivered: {
      title: "Delivered!",
      subtitle: `Your order ${normalizedCode} has been delivered successfully.`,
      activeIdx: 3,
    },
    cancelled: {
      title: "Order Issue / Returned",
      subtitle: "Please contact support regarding this shipment.",
      activeIdx: 0,
    },
  };
  const meta = stageMeta[statusKey] || stageMeta.shipped;

  const ts = {
    ...(order?.stageTimestamps || {}),
    ...(courierResult?.stageTimestamps || {}),
  };
  if (!ts.confirmed && order?.timestamp) ts.confirmed = order.timestamp;
  const nowIso = courierResult?.updatedAt || new Date().toISOString();
  if (meta.activeIdx >= 0 && !ts.confirmed) ts.confirmed = nowIso;
  if (meta.activeIdx >= 1 && !ts.shipped) ts.shipped = nowIso;
  if (meta.activeIdx >= 2 && !ts.out_for_delivery) ts.out_for_delivery = nowIso;
  if (meta.activeIdx >= 3 && !ts.delivered) ts.delivered = nowIso;

  const stageDefs = [
    { key: "confirmed", label: "Order Confirmed" },
    { key: "shipped", label: "Shipped" },
    { key: "out_for_delivery", label: "Out for Delivery" },
    { key: "delivered", label: "Delivered" },
  ];

  const steps = stageDefs.map((s, idx) => {
    let state = "pending";
    if (statusKey === "cancelled") {
      state = idx === 0 ? "done" : "pending";
    } else if (statusKey === "delivered") {
      state = "done";
    } else if (idx < meta.activeIdx) {
      state = "done";
    } else if (idx === meta.activeIdx) {
      state = "active";
    }
    const timeVal = state === "pending" ? "Pending" : formatStageTimestamp(ts[s.key]) || "Completed";
    return {
      key: s.key,
      label: s.label,
      time: timeVal,
      state,
    };
  });

  const rawPrice =
    order?.price !== undefined && order?.price !== null && order?.price !== ""
      ? order.price
      : matchedProd?.price ?? config?.pricing?.defaultPrice ?? 0;
  const priceNum = Number(rawPrice);
  const currency = config?.pricing?.currencyLabel || "DA";
  const formattedPrice = Number.isFinite(priceNum)
    ? `${priceNum.toLocaleString("en-US")} ${currency}`
    : `${currency}`;

  const defaultEta =
    statusKey === "delivered"
      ? `🎉 Order ${normalizedCode} was delivered successfully.`
      : statusKey === "out_for_delivery"
      ? "🚚 Your order is out for delivery! Expected soon."
      : statusKey === "shipped"
      ? `🚚 In transit via ${courierName}${order?.wilaya ? ` → ${order.wilaya}` : ""}.`
      : `📦 Being prepared for dispatch via ${courierName}.`;

  return {
    trackingNumber: normalizedCode,
    rawTrackingNumber: cleanTrackingCodeForApi(code),
    courierName,
    statusKey,
    statusTitle: meta.title,
    statusSubtitle: meta.subtitle,
    rawCourierStatus: courierResult?.rawStatus || statusKey,
    source: courierResult?.source || "local_order",
    customerName: order?.name || "",
    wilaya: order?.wilaya || "",
    etaText: courierResult?.etaText || order?.etaText || defaultEta,
    footerTime: formatShortTime(courierResult?.updatedAt || order?.timestamp),
    product: {
      name: order?.productName || matchedProd?.name || "Order Item",
      variant: order?.variant || matchedProd?.variants || "Standard",
      qty: Number(order?.qty) > 0 ? Number(order.qty) : 1,
      price: priceNum,
      formattedPrice,
      currency,
      imageUrl: order?.imageUrl || matchedProd?.imageUrl || "",
    },
    steps,
  };
}

export function formatTrackingReplyMessage(trackingCard, config = {}) {
  if (!trackingCard) return "";
  const storeName = config?.brand?.storeName || config?.brand?.agentName || "AY-MA";
  const greeting = trackingCard.customerName
    ? `Hi ${trackingCard.customerName}! 👋\n`
    : "";

  if (trackingCard.statusKey === "delivered") {
    return `${greeting}Delivered! 🎉\nYour order ${trackingCard.trackingNumber} has been delivered successfully.\nThank you for shopping with ${storeName}!`;
  }
  if (trackingCard.statusKey === "out_for_delivery") {
    return `${greeting}Great news! 🚚\nYour order ${trackingCard.trackingNumber} is Out for Delivery via ${trackingCard.courierName}.\n${trackingCard.etaText}`;
  }
  if (trackingCard.statusKey === "shipped") {
    return `${greeting}Great news! Your order ${trackingCard.trackingNumber} has been shipped (${trackingCard.statusTitle}) via ${trackingCard.courierName}.\n${trackingCard.etaText}`;
  }
  if (trackingCard.statusKey === "cancelled") {
    return `${greeting}Update on order ${trackingCard.trackingNumber}: status is currently "${trackingCard.rawCourierStatus}". Please message us so our team can help.`;
  }
  return `${greeting}Your order ${trackingCard.trackingNumber} is Confirmed and being prepared for dispatch via ${trackingCard.courierName}.`;
}
