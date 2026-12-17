const ALGERIAN_PHONE_REGEX = /(?:\+?213|0)[567](?:[\s.,\-\/]*\d){8}\b/;

const ORDER_FIELD_PATTERNS = [
  /(?:^|[\s\n:])(الاسم|الإسم|اسم|اللقب|لقب)(?=[\s\n:]|$)/i,
  /(?:^|[\s\n:])(الهاتف|رقم الهاتف|هاتف|النمرة|رقم)(?=[\s\n:]|$)/i,
  /(?:^|[\s\n:])(البلدية|بلدية|الدائرة|دائرة|العنوان|عنوان)(?=[\s\n:]|$)/i,
  /(?:^|[\s\n:])(الولاية|ولاية)(?=[\s\n:]|$)/i,
  /(?:^|[\s\n:])(الطلبية|طلبية|تأكيد الطلب|تاكيد الطلب|لتأكيد الطلبية|لتاكيد الطلبيه|توصيل للمكتب|توصيل للبيت)(?=[\s\n:]|$)/i,
  /\b(nom|prenom|prénom|telephone|téléphone|tel|commune|daira|adresse|commande|confirmer)\b/i,
];

const SINGLE_LINE_ORDER_START_REGEX =
  /^(الاسم|الإسم|اللقب|الهاتف|رقم الهاتف|الدائرة|دائرة|البلدية|بلدية|العنوان|nom|prenom|prénom|tel|telephone|téléphone|commune|daira|adresse)\b/i;

export function isOrderMessage(text, config = null) {
  if (!text || typeof text !== "string") return false;
  if (config?.messaging?.orderAutoSilence === false) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;

  if (ALGERIAN_PHONE_REGEX.test(trimmed)) return true;

  if (SINGLE_LINE_ORDER_START_REGEX.test(trimmed)) {
    return true;
  }

  const customKeywords = Array.isArray(config?.messaging?.customOrderKeywords)
    ? config.messaging.customOrderKeywords
    : [];
  const lower = trimmed.toLowerCase();
  if (customKeywords.some((kw) => kw && lower.includes(String(kw).toLowerCase()))) {
    return true;
  }

  let matchedFields = 0;
  for (const pattern of ORDER_FIELD_PATTERNS) {
    if (pattern.test(trimmed)) {
      matchedFields += 1;
    }
  }

  if (matchedFields >= 2) return true;

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 2 && matchedFields >= 1) {
    return true;
  }

  return false;
}

export function isStoreOrderPromptEcho(text) {
  if (!text || typeof text !== "string") return false;
  const trimmed = text.trim();
  return (
    /(لتأكيد الطلبية|لتاكيد الطلبيه|تأكيد الطلب|الاسم.*اللقب|الولاية\s*و\s*البلدية|توصيل للمكتب او للبيت)/i.test(
      trimmed
    ) || isOrderMessage(trimmed)
  );
}

export function extractOrderDetails(text, config = null) {
  if (!text || typeof text !== "string") return {};
  const phoneMatch = text.match(ALGERIAN_PHONE_REGEX);
  const phone = phoneMatch ? phoneMatch[0].replace(/[\s.,\-\/]+/g, "") : null;

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let name = null;
  let wilaya = null;
  let location = null;

  for (const line of lines) {
    if (!name && /^(?:الاسم|الإسم|nom|name)[\s:]+(.+)/i.test(line)) {
      name = line.replace(/^(?:الاسم|الإسم|nom|name)[\s:]+/i, "").trim();
    } else if (!wilaya && /^(?:الولاية|ولاية|wilaya)[\s:]+(.+)/i.test(line)) {
      wilaya = line.replace(/^(?:الولاية|ولاية|wilaya)[\s:]+/i, "").trim();
    } else if (
      !location &&
      /^(?:البلدية|بلدية|الدائرة|دائرة|العنوان|commune|daira|adresse)[\s:]+(.+)/i.test(
        line
      )
    ) {
      location = line.replace(/^(?:العنوان|adresse)[\s:]+/i, "").trim();
    }
  }

  let productName = null;
  const products = Array.isArray(config?.products) ? config.products : [];
  const lower = text.toLowerCase();
  for (const p of products) {
    const cues = [p.name, ...(Array.isArray(p.keywords) ? p.keywords : [])]
      .map((s) => String(s || "").trim().toLowerCase())
      .filter((s) => s.length >= 2);
    if (cues.some((c) => lower.includes(c))) {
      productName = p.name;
      break;
    }
  }

  return { name, wilaya, location, phone, productName };
}
