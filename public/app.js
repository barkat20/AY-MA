(() => {
  "use strict";

  const STORAGE_SECRET = "ayma_admin_secret";
  const STORAGE_AUTH_TOKEN = "ayma_auth_token";
  const STORAGE_LANG = "ayma_ui_lang";
  const STORAGE_THEME = "ayma_theme";

  const EYE_OPEN_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  const I18N = {
    en: {
      "nav.overview": "Overview",
      "nav.simulator": "Chat Simulator",
      "nav.checkout": "Order / Commander",
      "nav.checkoutShort": "Order Now",
      "nav.products": "Products & Pricing",
      "nav.messaging": "Voice & Messages",
      "nav.delivery": "Delivery & Tariffs",
      "nav.integrations": "APIs & Integrations",
      "nav.orders": "Orders & Logs",
      "nav.users": "Clients & Auth",
      "nav.brand": "Brand & White-Label",
      "badge.voice": "Voice",
      "status.running": "Running",
      "status.stopped": "Paused",
      "action.pauseAgent": "Pause",
      "action.startAgent": "Start",
      "action.pauseAgentFull": "Pause Agent",
      "action.startAgentFull": "Start Agent",
      "common.privacyPolicy": "Privacy Policy",
      "common.dataDeletion": "Data Deletion",
      "common.lockSession": "Lock Console",
      "common.saveChanges": "Save Changes",
      "common.cancel": "Cancel",
      "common.confirm": "Confirm",
      "common.copy": "Copy",
      "common.refresh": "Refresh",
      "common.delete": "Delete",
      "common.edit": "Edit",
      "common.save": "Save",
      "common.reset": "Reset",
      "common.configure": "Configure",
      "common.ready": "Ready",
      "common.needed": "Action needed",
      "overview.heroDesc": "Automated Facebook Messenger, Instagram DM & Comment sales assistant.",
      "overview.testInSimulator": "Test in Simulator",
      "overview.checklistTitle": "Setup Readiness Checklist",
      "overview.checklistDesc": "Complete these steps so your assistant can reply automatically across Facebook & Instagram.",
      "overview.backupTitle": "Backup & Portability",
      "overview.backupDesc": "Export your store configuration to JSON, restore from a backup, or reset to factory defaults.",
      "overview.includeSecrets": "Include API keys & secret tokens in export",
      "overview.exportJson": "Export Config JSON",
      "overview.importJson": "Import Config JSON",
      "overview.resetDefaults": "Reset to Defaults",
      "kpi.totalOrders": "Total Orders",
      "kpi.newOrders": "New Orders",
      "kpi.priceReplies": "Price Replies Sent",
      "kpi.deliveryReplies": "Delivery Replies Sent",
      "kpi.commentReplies": "Comment Replies Sent",
      "check.publicUrl": "Public HTTPS URL",
      "check.publicUrlSub": "Needed for Meta webhook & hosted voice audio",
      "check.voice": "Voice Message Ready",
      "check.voiceSub": "Upload an audio note or set an external voice URL",
      "check.meta": "Meta FB / IG Token",
      "check.metaSub": "Connect Facebook Page or Instagram account token",
      "check.ai": "AI Engine Key (Gemini / OpenAI)",
      "check.aiSub": "Optional for smarter dialect & FAQ understanding",
      "check.products": "Product Catalog Configured",
      "check.productsSub": "At least one active product with a price",
      "sim.title": "Live Chat Simulator",
      "sim.desc": "Preview how AY-MA detects intent, matches products, calculates wilaya delivery, and sends voice notes without touching live customers.",
      "sim.channel": "Channel",
      "sim.gender": "Gender",
      "sim.genderAuto": "Auto",
      "sim.genderMale": "Male",
      "sim.genderFemale": "Female",
      "sim.voiceMode": "Voice Reply",
      "sim.voiceDefault": "Saved Setting",
      "sim.voiceAiFemale": "AI Darija Voice (Female)",
      "sim.voiceAiMale": "AI Darija Voice (Male)",
      "sim.voiceStatic": "Uploaded Audio",
      "sim.voiceTextOnly": "Text Only",
      "sim.reset": "Reset Conversation",
      "sim.quickTest": "Quick tests:",
      "sim.inputPlaceholder": "Message (Darija, FR, EN)...",
      "sim.send": "Send",
      "sim.sendVoiceTest": "Audio",
      "sim.micBtn": "Mic",
      "sim.stopMicBtn": "Stop",
      "sim.audioTooltip": "Upload an audio file to test voice understanding",
      "sim.recording": "Recording voice message…",
      "sim.cancelRec": "✕ Cancel",
      "sim.stopSendRec": "⏹ Stop & Send",
      "sim.empty": "Send a test message or click a quick chip above to simulate a customer conversation.",
      "sim.guestBannerTitle": "🚀 Test AY-MA Live!",
      "sim.guestBannerSub": "Try sending a text or voice message below. Ready to get your store account?",
      "sim.welcomeTitle": "Test Your AI Sales Assistant Live",
      "sim.welcomeSub": "Send a text or voice note in Darija, Arabic, French, or English to preview instant replies, 58-wilaya delivery & DHD Stop Desk pricing, and live order tracking.",
      "sim.capLang": "🗣️ Darija · FR · EN",
      "sim.capVoice": "🎙️ Voice Notes",
      "sim.capDelivery": "🚚 58 Wilayas + DHD Stop Desk",
      "sim.capTracking": "📦 Order Tracking",
      "sim.starterLabel": "Try a conversation starter:",
      "sim.thinking": "Thinking & checking catalog...",
      "sim.listening": "Listening & analyzing voice note...",
      "sim.copyReply": "Copy",
      "sim.copied": "Copied",
      "sim.voiceReplyBadge": "🎙️ Voice Reply",
      "sim.viewScript": "Transcript / Script",
      "sim.silentReply": "(No reply sent — bot stayed silent)",
      "sim.inspectorTitle": "AI Decision Inspector",
      "sim.inspectorEmpty": "Send a message to inspect detected intent, matched product, context memory & AI engine.",
      "sim.inspIntent": "Intent / Action",
      "sim.inspProduct": "Matched Product",
      "sim.inspMemory": "Context Memory",
      "sim.inspProvider": "AI Engine",
      "sim.inspVoiceHeard": "Voice Heard",
      "sim.inspReason": "Decision",
      "vl.title": "Incoming Voice Listener (Understand Client Voice Notes)",
      "vl.desc": "Automatically listen to customer voice messages on Messenger & Instagram. If unclear, AY-MA asks gently once; if still unclear again, it stays silent.",
      "vl.enabled": "Listen to Voice Notes",
      "vl.unclearMode": "Clarification Reply Format (1st Unclear Voice)",
      "vl.smartRuleHint": "2nd consecutive unclear voice stays silent automatically so human support can step in.",
      "vl.unclearText": "Fallback Gentle Clarification Text",
      "products.pricingTitle": "Currency & Display Settings",
      "products.pricingDesc": "Configure your store currency labels and optional Algerian \"Alf\" price formatting.",
      "products.currencyLabel": "Currency Label (Latin)",
      "products.currencyArabic": "Currency Label (Arabic)",
      "products.enableAlf": "Enable \"Alf\" Display",
      "products.enableAlfHint": "Shows e.g. (250 ألف) alongside 2500 DA",
      "products.catalogTitle": "Product Catalog",
      "products.catalogDesc": "Add one or multiple products with custom keywords, reply text, and per-product voice messages.",
      "products.addProduct": "Add Product",
      "products.name": "Product Name",
      "products.price": "Price",
      "products.variants": "Variants / Colors / Sizes",
      "products.keywords": "Matching Keywords (comma-separated)",
      "products.description": "Short Description",
      "products.customReply": "Custom Price Reply Text (optional — overrides global template)",
      "products.voiceFile": "Product Voice File (optional)",
      "products.voiceUrl": "Product Voice URL (optional)",
      "products.active": "Active in Catalog",
      "products.isDefault": "Default Product",
      "products.saveProduct": "Save Product",
      "messaging.heading": "Voice Library & Automated Replies",
      "messaging.subheading": "Manage your voice notes, channels, comment automation, and smart AI behavior.",
      "messaging.saveAll": "Save Messaging Settings",
      "messaging.voiceLibrary": "Voice Library",
      "messaging.voiceLibraryDesc": "Upload MP3, OGG, M4A, AAC, WAV, or OPUS audio files (max 25MB).",
      "messaging.dropHint": "Drag & drop an audio file here, or",
      "messaging.chooseFile": "Choose Audio File",
      "messaging.externalVoiceUrl": "External Voice URL (optional override)",
      "messaging.externalVoiceHint": "If set, Meta fetches this HTTPS URL directly instead of uploaded local files.",
      "messaging.flowTitle": "Reply Flow & Channels",
      "messaging.flowDesc": "Choose active channels, reply sequence, and cooldown behavior.",
      "messaging.sendOrder": "Send Order",
      "messaging.sendOrderTextVoice": "Text then Voice Note",
      "messaging.sendOrderVoiceText": "Voice Note then Text",
      "messaging.sendOrderTextOnly": "Text Only",
      "messaging.sendOrderVoiceOnly": "Voice Note Only",
      "messaging.priceReplyText": "Default Price Reply Text",
      "messaging.cooldown": "Reply Cooldown (minutes)",
      "messaging.takeover": "Human Takeover Pause (minutes)",
      "messaging.commentsTitle": "Comments Automation",
      "messaging.commentsDesc": "Automatically reply to post comments and send a private DM with your offer.",
      "messaging.replyToComments": "Auto-Reply to Post Comments",
      "messaging.replyToCommentsHint": "Replies publicly + triggers private DM",
      "messaging.commentPolling": "Background Comment Polling",
      "messaging.commentPollingHint": "Fallback scanner if webhook misses comments",
      "messaging.commentReplyText": "Public Comment Reply Text",
      "messaging.pollInterval": "Poll Interval (seconds, min 10)",
      "messaging.activateFbWebhook": "Activate FB Comment Webhook",
      "messaging.scanCommentsNow": "Scan Recent Comments Now",
      "messaging.diagnostics": "Diagnostics",
      "messaging.smartAiTitle": "Smart AI & Custom Keywords",
      "messaging.smartAiDesc": "Teach the AI about your store, configure FAQ behavior, and customize keyword rules.",
      "messaging.smartFaq": "Smart FAQ & Total Price Replies",
      "messaging.smartFaqHint": "Answers total price (product + wilaya) & store FAQs",
      "messaging.orderAutoSilence": "Auto-Silence on Order Details",
      "messaging.orderAutoSilenceHint": "Pauses bot when phone/address is received",
      "messaging.storeKnowledge": "Store Knowledge Base",
      "messaging.aiSystemPrompt": "Custom AI System Prompt (optional)",
      "messaging.replyGeneral": "Reply to General Greetings",
      "messaging.replyGeneralHint": "Sends a greeting when message isn't price/delivery",
      "messaging.generalReplyText": "General Greeting Text",
      "messaging.customPriceKw": "Custom Price Keywords (comma-separated)",
      "messaging.customOrderKw": "Custom Order Keywords",
      "messaging.ignoreKw": "Ignore Keywords",
      "messaging.intentModesTitle": "Output Mode per Built-in Reply (Full Control)",
      "messaging.modeDelivery": "Delivery Tariffs",
      "messaging.modeAskWilaya": "Ask Wilaya Prompt",
      "messaging.modeSmartFaq": "Smart FAQ & Total Price",
      "messaging.modeGeneral": "General Greetings",
      "rules.cardTitle": "Custom AI Reply Rules & Scenarios (Full Control)",
      "rules.cardDesc": "Add exact messages or scenarios the AI should answer, choose Text Only, Voice Only, or Both per rule, and let AI analyze the conversation before replying.",
      "rules.analyzeToggle": "Analyze Conversation Before Answering",
      "rules.addRule": "Add Reply Rule",
      "rules.modalAdd": "Add Reply Rule",
      "rules.modalEdit": "Edit Reply Rule",
      "rules.name": "Rule Name",
      "rules.enabled": "Rule Active",
      "rules.enabledHint": "AI & keyword engine will use this rule",
      "rules.condition": "When should the AI answer this? (Customer scenario)",
      "rules.keywords": "Trigger Keywords (optional, comma-separated — works even without AI)",
      "rules.responseMode": "Reply Format (Full Control)",
      "rules.modeBoth": "Both (Text + Voice)",
      "rules.modeTextOnly": "Text Only",
      "rules.modeVoiceOnly": "Voice Only",
      "rules.sendOrder": "Send Order (when Both)",
      "rules.replyText": "Message Text to Send (or base facts for AI)",
      "rules.voiceSource": "Voice Source",
      "rules.voiceAi": "AI Darija Voice Generator",
      "rules.voiceFile": "Uploaded Audio File",
      "rules.voiceUrl": "External Audio URL",
      "rules.voiceGender": "AI Voice Speaker Gender",
      "rules.voiceGenderAuto": "Default (from Voice Generator)",
      "rules.pickAudioFile": "Audio File from Voice Library",
      "rules.externalAudioUrl": "External Audio URL",
      "rules.voiceScript": "Custom AI Voice Script (optional — leave blank to speak the analyzed answer in Darija)",
      "rules.aiAdapt": "Analyze Full Conversation & Adapt Answer",
      "rules.aiAdaptHint": "AI reads previous messages (product, wilaya, language) to tailor the exact reply naturally",
      "rules.saveRule": "Save Rule",
      "fullAi.title": "AI Manages All Conversations (Full Product & Context Analysis)",
      "fullAi.desc": "When ON, AI analyzes the full conversation history and your product catalog (prices, colors, delivery, knowledge) before answering every message.",
      "fullAi.replyWith": "Answer with:",
      "fullAi.msgOnly": "💬 Message Only",
      "fullAi.voiceOnly": "🎙️ Voice Only",
      "fullAi.both": "💬 + 🎙️ Both",
      "vg.title": "AI Voice Generator (Algerian Darija)",
      "vg.desc": "Optional: automatically generate a natural human-like Algerian Darija voice note announcing your exact product & price in Male or Female voices.",
      "vg.activate": "Activate",
      "vg.engine": "Voice Engine",
      "vg.engineAuto": "Auto Best Available (Azure DZ → ElevenLabs → Gemini → OpenAI)",
      "vg.gender": "Voice Gender",
      "vg.female": "Female",
      "vg.male": "Male",
      "vg.speaker": "Select Voice",
      "vg.tone": "Darija Tone & Style",
      "vg.toneFriendly": "Friendly & Warm Store Owner",
      "vg.toneEnergetic": "Energetic & Upbeat Promo",
      "vg.toneCalm": "Calm & Polite Boutique Advisor",
      "vg.speed": "Speaking Pace",
      "vg.customVoiceId": "Custom / Cloned Voice ID (ElevenLabs)",
      "vg.optimizePron": "Algerian Darija Number Pronunciation",
      "vg.optimizePronHint": "Converts 3200 DA into spoken Darija words (تلت آلاف وميتين دينار / تلت مية وعشرين ألف)",
      "vg.aiPolish": "AI Darija Accent & Tashkeel Polisher",
      "vg.aiPolishHint": "Polishes mixed text into natural spoken Algerian Darija using Gemini/OpenAI",
      "vg.scriptTemplate": "Spoken Voice Script Template",
      "vg.testPrice": "Test Price",
      "vg.generateListen": "Generate & Listen",
      "vg.fallbackStatic": "Fallback to uploaded audio if TTS fails",
      "integ.ttsTitle": "Voice Generator APIs (Algerian Darija TTS)",
      "integ.ttsDesc": "Azure Speech gives native Algerian Arabic voices (ar-DZ-AminaNeural & ar-DZ-IsmaelNeural). Gemini and OpenAI keys above also work automatically for AI Voice Generation.",
      "delivery.settingsTitle": "Delivery Settings & Templates",
      "delivery.settingsDesc": "Customize your courier name, reply template, and gender-aware \"which wilaya?\" prompts.",
      "delivery.saveSettings": "Save Delivery Settings",
      "delivery.enabled": "Enable Delivery Replies",
      "delivery.enabledHint": "Automatically reply with wilaya shipping tariffs",
      "delivery.courierName": "Courier Name",
      "delivery.deskUnavailableLabel": "Stop-Desk Unavailable Label",
      "delivery.replyTemplate": "Delivery Reply Template",
      "delivery.unavailableMessage": "Zone Unavailable Message",
      "delivery.askMale": "Ask Prompt (Male)",
      "delivery.askFemale": "Ask Prompt (Female)",
      "delivery.askNeutral": "Ask Prompt (Neutral)",
      "delivery.bulkTitle": "Bulk Tariff Adjustments",
      "delivery.bulkDesc": "Increase/decrease all zones at once or set a flat shipping rate.",
      "delivery.deltaHome": "Home Delta (+/-)",
      "delivery.deltaDesk": "Desk Delta (+/-)",
      "delivery.applyDelta": "Apply Delta",
      "delivery.flatHome": "Flat Home Price",
      "delivery.flatDesk": "Flat Desk Price",
      "delivery.applyFlat": "Set Flat Rate",
      "delivery.resetAll": "Reset All Zones to Defaults",
      "delivery.addZoneTitle": "Add Custom Delivery Zone",
      "delivery.addZoneDesc": "Add a new commune, country, or custom shipping zone beyond the 58 wilayas.",
      "delivery.zoneCode": "Zone Code (e.g. 59)",
      "delivery.zoneAliases": "Aliases (comma-separated)",
      "delivery.zoneNameAr": "Arabic Name",
      "delivery.zoneNameFr": "Latin / French Name",
      "delivery.homePrice": "Home Price",
      "delivery.deskPrice": "Desk Price (blank = N/A)",
      "delivery.addZoneBtn": "+ Add Custom Zone",
      "delivery.zonesTableTitle": "Wilayas & Delivery Zones",
      "delivery.zonesTableDesc": "Edit prices inline and click Save on any row, or inspect the live Arabic customer reply preview.",
      "delivery.searchPlaceholder": "Search wilaya, code, alias...",
      "delivery.filterAll": "All Zones",
      "delivery.filterModified": "Modified",
      "delivery.filterCustom": "Custom",
      "delivery.filterUnavailable": "Unavailable",
      "delivery.colCode": "Code",
      "delivery.colZone": "Zone",
      "delivery.colHome": "Home Price",
      "delivery.colDesk": "Desk Price",
      "delivery.colAvail": "Available",
      "delivery.colPreview": "Live Reply Preview",
      "delivery.colActions": "Actions",
      "integ.heading": "APIs & Integrations",
      "integ.subheading": "Connect Meta Messenger/Instagram webhooks and configure Gemini or OpenAI engines.",
      "integ.saveAll": "Save API Settings",
      "integ.webhookTitle": "Webhook & Security Setup",
      "integ.webhookDesc": "Paste this Callback URL and Verify Token into Meta App Dashboard → Webhooks.",
      "integ.callbackUrl": "Callback URL (auto-detected)",
      "integ.verifyToken": "Meta Verify Token",
      "integ.publicBaseUrl": "Public HTTPS Base URL",
      "integ.useCurrentHost": "Use Current Host",
      "integ.publicUrlHint": "Required so Instagram & Messenger can download hosted audio files.",
      "integ.adminSecret": "Dashboard Admin Secret",
      "integ.adminSecretHint": "Protects all /api/* routes with a passphrase lock screen.",
      "integ.metaTitle": "Meta Business Suite (FB & IG)",
      "integ.metaDesc": "Provide Page & Instagram tokens and test live API connectivity.",
      "integ.igGraph": "Use Instagram Graph",
      "integ.testFb": "Test Facebook",
      "integ.testIg": "Test Instagram",
      "integ.aiTitle": "AI Engines",
      "integ.aiDesc": "Select how customer intent, dialect, and product matching are powered.",
      "integ.aiProvider": "Preferred AI Provider",
      "integ.aiAuto": "Auto (Gemini → OpenAI → Keywords)",
      "integ.aiKeyword": "Keyword-only (No AI API)",
      "integ.testGemini": "Test Gemini",
      "integ.testOpenai": "Test OpenAI",
      "integ.loadGeminiModels": "Load My Models",
      "integ.geminiModelsHint": "Paste your key to automatically load the exact Gemini models available on your account.",
      "orders.title": "Customer Orders",
      "orders.desc": "Automatically captured when customers send their phone number, name, or delivery address.",
      "orders.searchPlaceholder": "Search name, phone, wilaya...",
      "orders.allStatuses": "All Statuses",
      "orders.statusNew": "New",
      "orders.statusConfirmed": "Confirmed",
      "orders.statusShipped": "Shipped",
      "orders.statusCancelled": "Cancelled",
      "orders.exportCsv": "Export CSV",
      "orders.colTime": "Time",
      "orders.colChannel": "Channel",
      "orders.colCustomer": "Customer",
      "orders.colPhone": "Phone",
      "orders.colWilaya": "Wilaya / Location",
      "orders.colProduct": "Product",
      "orders.colMessage": "Message",
      "orders.colStatus": "Status",
      "orders.colActions": "Actions",
      "logs.title": "Activity Logs",
      "logs.desc": "Real-time record of incoming webhooks, AI routing decisions, voice replies, and errors.",
      "logs.clear": "Clear Logs",
      "logs.colTime": "Time",
      "logs.colChannel": "Channel",
      "logs.colAction": "Action",
      "logs.colDetails": "Details",
      "brand.title": "Brand & White-Label Identity",
      "brand.desc": "Customize your assistant name, store identity, accent color, and Meta App Review legal pages.",
      "brand.previewPrivacy": "Preview Privacy",
      "brand.previewDeletion": "Preview Data Deletion",
      "brand.save": "Save Brand Settings",
      "brand.agentName": "Assistant / Agent Name",
      "brand.storeName": "Store Name",
      "brand.storeTagline": "Store Tagline",
      "brand.contactEmail": "Support Contact Email",
      "brand.primaryColor": "Brand Accent Color",
      "brand.uiLanguage": "Default Dashboard Language",
      "brand.privacyText": "Custom Privacy Policy Text (optional)",
      "brand.deletionText": "Custom Data Deletion Text (optional)",
      "unlock.title": "Console Protected",
      "unlock.desc": "Enter your ADMIN_SECRET passphrase to unlock the AY-MA dashboard.",
      "unlock.label": "Admin Secret",
      "unlock.submit": "Unlock Dashboard",
    },
    fr: {
      "nav.overview": "Vue d'ensemble",
      "nav.simulator": "Simulateur Chat",
      "nav.checkout": "Commander",
      "nav.checkoutShort": "Commander",
      "nav.products": "Produits & Prix",
      "nav.messaging": "Voix & Messages",
      "nav.delivery": "Livraison & Tarifs",
      "nav.integrations": "APIs & Intégrations",
      "nav.orders": "Commandes & Logs",
      "nav.users": "Clients & Auth",
      "nav.brand": "Marque & White-Label",
      "badge.voice": "Voix",
      "status.running": "Actif",
      "status.stopped": "En pause",
      "action.pauseAgent": "Pause",
      "action.startAgent": "Démarrer",
      "action.pauseAgentFull": "Mettre en pause",
      "action.startAgentFull": "Démarrer l'agent",
      "common.privacyPolicy": "Confidentialité",
      "common.dataDeletion": "Suppression données",
      "common.lockSession": "Verrouiller",
      "common.saveChanges": "Enregistrer",
      "common.cancel": "Annuler",
      "common.confirm": "Confirmer",
      "common.copy": "Copier",
      "common.refresh": "Actualiser",
      "common.delete": "Supprimer",
      "common.edit": "Modifier",
      "common.save": "Enregistrer",
      "common.reset": "Réinitialiser",
      "common.configure": "Configurer",
      "common.ready": "Prêt",
      "common.needed": "À configurer",
      "overview.heroDesc": "Assistant commercial automatisé pour Facebook Messenger, Instagram DM et Commentaires.",
      "overview.testInSimulator": "Tester dans le simulateur",
      "overview.checklistTitle": "Liste de préparation",
      "overview.checklistDesc": "Complétez ces étapes pour activer les réponses automatiques sur Facebook et Instagram.",
      "overview.backupTitle": "Sauvegarde & Portabilité",
      "overview.backupDesc": "Exportez votre configuration en JSON, restaurez une sauvegarde ou réinitialisez par défaut.",
      "overview.includeSecrets": "Inclure les clés API et jetons secrets dans l'export",
      "overview.exportJson": "Exporter Config JSON",
      "overview.importJson": "Importer Config JSON",
      "overview.resetDefaults": "Réinitialiser par défaut",
      "kpi.totalOrders": "Total Commandes",
      "kpi.newOrders": "Nouvelles",
      "kpi.priceReplies": "Réponses Prix",
      "kpi.deliveryReplies": "Réponses Livraison",
      "kpi.commentReplies": "Réponses Commentaires",
      "check.publicUrl": "URL HTTPS Publique",
      "check.publicUrlSub": "Requise pour le webhook Meta et les notes vocales hébergées",
      "check.voice": "Message Vocal Prêt",
      "check.voiceSub": "Importez un fichier audio ou définissez une URL vocale externe",
      "check.meta": "Jeton Meta FB / IG",
      "check.metaSub": "Connectez votre Page Facebook ou compte Instagram",
      "check.ai": "Clé Moteur IA (Gemini / OpenAI)",
      "check.aiSub": "Optionnel pour une meilleure compréhension des dialectes et FAQ",
      "check.products": "Catalogue Produits Configuré",
      "check.productsSub": "Au moins un produit actif avec un prix",
      "sim.title": "Simulateur de Chat en Direct",
      "sim.desc": "Testez la détection d'intention, la correspondance produit, la livraison par wilaya et l'audio sans contacter de vrais clients.",
      "sim.channel": "Canal",
      "sim.gender": "Genre",
      "sim.genderAuto": "Auto",
      "sim.genderMale": "Homme",
      "sim.genderFemale": "Femme",
      "sim.voiceMode": "Réponse Vocale",
      "sim.voiceDefault": "Réglage enregistré",
      "sim.voiceAiFemale": "Voix IA Darija (Femme)",
      "sim.voiceAiMale": "Voix IA Darija (Homme)",
      "sim.voiceStatic": "Audio importé",
      "sim.voiceTextOnly": "Texte uniquement",
      "sim.reset": "Réinitialiser",
      "sim.quickTest": "Tests rapides :",
      "sim.inputPlaceholder": "Écrire un message...",
      "sim.send": "Envoyer",
      "sim.sendVoiceTest": "Audio",
      "sim.micBtn": "Micro",
      "sim.stopMicBtn": "Stop",
      "sim.audioTooltip": "Importer un fichier audio pour tester l'écoute vocale",
      "sim.recording": "Enregistrement vocal en cours…",
      "sim.cancelRec": "✕ Annuler",
      "sim.stopSendRec": "⏹ Envoyer vocal",
      "sim.empty": "Envoyez un message ou cliquez sur un bouton rapide ci-dessus pour simuler une conversation.",
      "sim.guestBannerTitle": "🚀 Testez AY-MA en direct !",
      "sim.guestBannerSub": "Envoyez un message texte ou vocal ci-dessous. Prêt à créer votre compte boutique ?",
      "sim.welcomeTitle": "Testez votre assistant commercial IA",
      "sim.welcomeSub": "Envoyez un message ou vocal en Darija, Arabe, Français ou Anglais pour voir les réponses instantanées, la livraison 58 wilayas (DHD Stop Desk) et le suivi de commande.",
      "sim.capLang": "🗣️ Darija · FR · EN",
      "sim.capVoice": "🎙️ Notes Vocales",
      "sim.capDelivery": "🚚 58 Wilayas + DHD Stop Desk",
      "sim.capTracking": "📦 Suivi de Commande",
      "sim.starterLabel": "Essayez un exemple de discussion :",
      "sim.thinking": "Analyse et vérification du catalogue...",
      "sim.listening": "Écoute et analyse du vocal...",
      "sim.copyReply": "Copier",
      "sim.copied": "Copié",
      "sim.voiceReplyBadge": "🎙️ Réponse Vocale",
      "sim.viewScript": "Transcription / Script",
      "sim.silentReply": "(Aucune réponse — l'assistant est resté silencieux)",
      "sim.inspectorTitle": "Inspecteur de décision IA",
      "sim.inspectorEmpty": "Envoyez un message pour inspecter l'intention, le produit, la mémoire et le moteur IA.",
      "sim.inspIntent": "Intention / Action",
      "sim.inspProduct": "Produit détecté",
      "sim.inspMemory": "Mémoire contexte",
      "sim.inspProvider": "Moteur IA",
      "sim.inspVoiceHeard": "Vocal compris",
      "sim.inspReason": "Décision",
      "vl.title": "Écoute Vocale Entrante (Comprendre les vocaux clients)",
      "vl.desc": "Écoute automatiquement les vocaux Messenger & Instagram. Si incompris, demande poliment une fois ; si encore incompris, reste silencieux.",
      "vl.enabled": "Écouter les notes vocales",
      "vl.unclearMode": "Format de clarification (1er vocal flou)",
      "vl.smartRuleHint": "Au 2e vocal incompréhensible de suite, l'assistant reste automatiquement silencieux.",
      "vl.unclearText": "Message poli de secours si le vocal n'est pas clair",
      "products.pricingTitle": "Devise & Affichage",
      "products.pricingDesc": "Configurez la devise du magasin et l'affichage optionnel en « Alf ».",
      "products.currencyLabel": "Devise (Latin)",
      "products.currencyArabic": "Devise (Arabe)",
      "products.enableAlf": "Afficher en « Alf »",
      "products.enableAlfHint": "Affiche ex. (250 ألف) à côté de 2500 DA",
      "products.catalogTitle": "Catalogue Produits",
      "products.catalogDesc": "Ajoutez un ou plusieurs produits avec mots-clés, texte de réponse et note vocale dédiée.",
      "products.addProduct": "Ajouter Produit",
      "products.name": "Nom du produit",
      "products.price": "Prix",
      "products.variants": "Variantes / Couleurs / Tailles",
      "products.keywords": "Mots-clés (séparés par virgule)",
      "products.description": "Description courte",
      "products.customReply": "Texte de réponse personnalisé (optionnel)",
      "products.voiceFile": "Fichier vocal du produit (optionnel)",
      "products.voiceUrl": "URL vocale du produit (optionnel)",
      "products.active": "Actif au catalogue",
      "products.isDefault": "Produit par défaut",
      "products.saveProduct": "Enregistrer le produit",
      "messaging.heading": "Bibliothèque Vocale & Réponses Automatiques",
      "messaging.subheading": "Gérez vos notes vocales, canaux, commentaires automatiques et IA intelligente.",
      "messaging.saveAll": "Enregistrer Messagerie",
      "messaging.voiceLibrary": "Bibliothèque Vocale",
      "messaging.voiceLibraryDesc": "Importez des fichiers MP3, OGG, M4A, AAC, WAV ou OPUS (max 25 Mo).",
      "messaging.dropHint": "Glissez-déposez un fichier audio ici, ou",
      "messaging.chooseFile": "Choisir un fichier audio",
      "messaging.externalVoiceUrl": "URL Vocale Externe (optionnel)",
      "messaging.externalVoiceHint": "Si défini, Meta télécharge cette URL HTTPS au lieu des fichiers locaux.",
      "messaging.flowTitle": "Flux de Réponse & Canaux",
      "messaging.flowDesc": "Activez les canaux, l'ordre d'envoi et les délais de pause.",
      "messaging.sendOrder": "Ordre d'envoi",
      "messaging.sendOrderTextVoice": "Texte puis Note Vocale",
      "messaging.sendOrderVoiceText": "Note Vocale puis Texte",
      "messaging.sendOrderTextOnly": "Texte Uniquement",
      "messaging.sendOrderVoiceOnly": "Note Vocale Uniquement",
      "messaging.priceReplyText": "Texte de réponse prix par défaut",
      "messaging.cooldown": "Délai entre réponses (minutes)",
      "messaging.takeover": "Pause prise en main humaine (minutes)",
      "messaging.commentsTitle": "Automatisation des Commentaires",
      "messaging.commentsDesc": "Répondez automatiquement aux commentaires et envoyez un message privé.",
      "messaging.replyToComments": "Répondre aux commentaires",
      "messaging.replyToCommentsHint": "Réponse publique + message privé",
      "messaging.commentPolling": "Vérification périodique des commentaires",
      "messaging.commentPollingHint": "Secours si le webhook manque un commentaire",
      "messaging.commentReplyText": "Texte de réponse au commentaire",
      "messaging.pollInterval": "Intervalle (secondes, min 10)",
      "messaging.activateFbWebhook": "Activer Webhook Commentaires FB",
      "messaging.scanCommentsNow": "Scanner les commentaires maintenant",
      "messaging.diagnostics": "Diagnostics",
      "messaging.smartAiTitle": "IA Intelligente & Mots-clés",
      "messaging.smartAiDesc": "Informez l'IA sur votre boutique et personnalisez les mots-clés.",
      "messaging.smartFaq": "FAQ Intelligente & Prix Total",
      "messaging.smartFaqHint": "Calcule le total (produit + livraison) et répond aux FAQ",
      "messaging.orderAutoSilence": "Silence auto sur commande",
      "messaging.orderAutoSilenceHint": "Met l'assistant en pause dès réception d'un numéro/adresse",
      "messaging.storeKnowledge": "Base de connaissances boutique",
      "messaging.aiSystemPrompt": "Prompt système IA personnalisé (optionnel)",
      "messaging.replyGeneral": "Répondre aux salutations générales",
      "messaging.replyGeneralHint": "Envoie un accueil hors questions prix/livraison",
      "messaging.generalReplyText": "Message d'accueil général",
      "messaging.customPriceKw": "Mots-clés Prix personnalisés",
      "messaging.customOrderKw": "Mots-clés Commande personnalisés",
      "messaging.ignoreKw": "Mots-clés à ignorer",
      "messaging.intentModesTitle": "Format de sortie par type de réponse (Contrôle total)",
      "messaging.modeDelivery": "Tarifs de livraison",
      "messaging.modeAskWilaya": "Question Wilaya",
      "messaging.modeSmartFaq": "FAQ Intelligente & Prix Total",
      "messaging.modeGeneral": "Salutations Générales",
      "rules.cardTitle": "Règles de Réponse IA Personnalisées (Contrôle Total)",
      "rules.cardDesc": "Ajoutez les messages exacts auxquels l'IA doit répondre, choisissez Texte uniquement, Audio uniquement ou Les deux, avec analyse complète de la conversation.",
      "rules.analyzeToggle": "Analyser la conversation avant de répondre",
      "rules.addRule": "Ajouter une Règle",
      "rules.modalAdd": "Ajouter une Règle de Réponse",
      "rules.modalEdit": "Modifier la Règle",
      "rules.name": "Nom de la règle",
      "rules.enabled": "Règle active",
      "rules.enabledHint": "L'IA et les mots-clés utiliseront cette règle",
      "rules.condition": "Quand l'IA doit-elle répondre ? (Scénario client)",
      "rules.keywords": "Mots-clés déclencheurs (optionnel, séparés par virgule)",
      "rules.responseMode": "Format de réponse (Contrôle total)",
      "rules.modeBoth": "Les deux (Texte + Vocal)",
      "rules.modeTextOnly": "Texte uniquement",
      "rules.modeVoiceOnly": "Vocal uniquement",
      "rules.sendOrder": "Ordre d'envoi (si Les deux)",
      "rules.replyText": "Message texte à envoyer (ou faits de base pour l'IA)",
      "rules.voiceSource": "Source vocale",
      "rules.voiceAi": "Générateur Vocal IA Darija",
      "rules.voiceFile": "Fichier audio importé",
      "rules.voiceUrl": "URL audio externe",
      "rules.voiceGender": "Genre de voix IA",
      "rules.voiceGenderAuto": "Par défaut (du Générateur Vocal)",
      "rules.pickAudioFile": "Fichier audio de la bibliothèque",
      "rules.externalAudioUrl": "URL audio externe",
      "rules.voiceScript": "Script vocal IA personnalisé (optionnel — vide = lit la réponse adaptée en Darija)",
      "rules.aiAdapt": "Analyser toute la conversation et adapter la réponse",
      "rules.aiAdaptHint": "L'IA lit l'historique (produit, wilaya, langue) pour formuler la réponse exacte",
      "rules.saveRule": "Enregistrer la Règle",
      "fullAi.title": "L'IA Gère Toute la Conversation (Analyse Complète & Produits)",
      "fullAi.desc": "Activé : l'IA analyse tout l'historique et les infos produits (prix, couleurs, livraison, boutique) avant chaque réponse.",
      "fullAi.replyWith": "Répondre par :",
      "fullAi.msgOnly": "💬 Message uniquement",
      "fullAi.voiceOnly": "🎙️ Vocal uniquement",
      "fullAi.both": "💬 + 🎙️ Les deux",
      "vg.title": "Générateur Vocal IA (Darija Algérienne)",
      "vg.desc": "Optionnel : génère automatiquement un message vocal naturel en Darija algérienne avec le prix exact, en voix Femme ou Homme.",
      "vg.activate": "Activer",
      "vg.engine": "Moteur Vocal",
      "vg.engineAuto": "Auto Meilleur Disponible (Azure DZ → ElevenLabs → Gemini → OpenAI)",
      "vg.gender": "Genre de Voix",
      "vg.female": "Femme",
      "vg.male": "Homme",
      "vg.speaker": "Choisir la Voix",
      "vg.tone": "Ton & Style Darija",
      "vg.toneFriendly": "Vendeur Chaleureux & Naturel",
      "vg.toneEnergetic": "Promo Dynamique & Enthousiaste",
      "vg.toneCalm": "Conseiller Boutique Calme & Poli",
      "vg.speed": "Vitesse de Parole",
      "vg.customVoiceId": "ID Voix Personnalisée / Clonée (ElevenLabs)",
      "vg.optimizePron": "Prononciation Darija des Chiffres",
      "vg.optimizePronHint": "Convertit 3200 DA en mots Darija parlés (تلت آلاف وميتين دينار / تلت مية وعشرين ألف)",
      "vg.aiPolish": "Polissage Accent & Voyelles Darija par IA",
      "vg.aiPolishHint": "Transforme le texte mixte en Darija algérienne naturelle via Gemini/OpenAI",
      "vg.scriptTemplate": "Modèle de Texte Vocal",
      "vg.testPrice": "Prix Test",
      "vg.generateListen": "Générer & Écouter",
      "vg.fallbackStatic": "Repli sur l'audio importé en cas d'échec",
      "integ.ttsTitle": "APIs Générateur Vocal (Darija Algérienne TTS)",
      "integ.ttsDesc": "Azure Speech offre des voix algériennes natives (ar-DZ-AminaNeural & ar-DZ-IsmaelNeural). Les clés Gemini et OpenAI ci-dessus fonctionnent aussi automatiquement.",
      "delivery.settingsTitle": "Paramètres & Modèles de Livraison",
      "delivery.settingsDesc": "Personnalisez le transporteur, le modèle de réponse et la question sur la wilaya.",
      "delivery.saveSettings": "Enregistrer Livraison",
      "delivery.enabled": "Activer réponses livraison",
      "delivery.enabledHint": "Répond automatiquement avec les tarifs par wilaya",
      "delivery.courierName": "Société de livraison",
      "delivery.deskUnavailableLabel": "Libellé Stop-Desk indisponible",
      "delivery.replyTemplate": "Modèle de réponse livraison",
      "delivery.unavailableMessage": "Message zone indisponible",
      "delivery.askMale": "Question (Homme)",
      "delivery.askFemale": "Question (Femme)",
      "delivery.askNeutral": "Question (Neutre)",
      "delivery.bulkTitle": "Ajustements en masse",
      "delivery.bulkDesc": "Augmentez/diminuez toutes les zones ou appliquez un tarif fixe.",
      "delivery.deltaHome": "Variation Domicile (+/-)",
      "delivery.deltaDesk": "Variation Bureau (+/-)",
      "delivery.applyDelta": "Appliquer variation",
      "delivery.flatHome": "Tarif fixe Domicile",
      "delivery.flatDesk": "Tarif fixe Bureau",
      "delivery.applyFlat": "Appliquer tarif fixe",
      "delivery.resetAll": "Tout réinitialiser par défaut",
      "delivery.addZoneTitle": "Ajouter une Zone Personnalisée",
      "delivery.addZoneDesc": "Ajoutez une commune ou zone spécifique au-delà des 58 wilayas.",
      "delivery.zoneCode": "Code Zone (ex. 59)",
      "delivery.zoneAliases": "Alias (séparés par virgule)",
      "delivery.zoneNameAr": "Nom en Arabe",
      "delivery.zoneNameFr": "Nom en Français / Latin",
      "delivery.homePrice": "Prix Domicile",
      "delivery.deskPrice": "Prix Bureau (vide = N/A)",
      "delivery.addZoneBtn": "+ Ajouter la zone",
      "delivery.zonesTableTitle": "Wilayas & Zones de Livraison",
      "delivery.zonesTableDesc": "Modifiez les tarifs en ligne et cliquez sur Enregistrer par ligne.",
      "delivery.searchPlaceholder": "Rechercher wilaya, code, alias...",
      "delivery.filterAll": "Toutes les zones",
      "delivery.filterModified": "Modifiées",
      "delivery.filterCustom": "Personnalisées",
      "delivery.filterUnavailable": "Indisponibles",
      "delivery.colCode": "Code",
      "delivery.colZone": "Zone",
      "delivery.colHome": "Domicile",
      "delivery.colDesk": "Stop-Desk",
      "delivery.colAvail": "Disponible",
      "delivery.colPreview": "Aperçu Réponse",
      "delivery.colActions": "Actions",
      "integ.heading": "APIs & Intégrations",
      "integ.subheading": "Connectez les webhooks Meta Messenger/Instagram et les moteurs Gemini ou OpenAI.",
      "integ.saveAll": "Enregistrer les APIs",
      "integ.webhookTitle": "Configuration Webhook & Sécurité",
      "integ.webhookDesc": "Copiez cette URL de rappel et le jeton de vérification dans Meta App Dashboard → Webhooks.",
      "integ.callbackUrl": "URL de rappel (auto-détectée)",
      "integ.verifyToken": "Meta Verify Token",
      "integ.publicBaseUrl": "URL de base HTTPS publique",
      "integ.useCurrentHost": "Utiliser l'hôte actuel",
      "integ.publicUrlHint": "Requise pour qu'Instagram et Messenger puissent lire vos fichiers audio.",
      "integ.adminSecret": "Secret Admin du Tableau de Bord",
      "integ.adminSecretHint": "Protège toutes les routes /api/* par un écran de verrouillage.",
      "integ.metaTitle": "Meta Business Suite (FB & IG)",
      "integ.metaDesc": "Saisissez vos jetons Page & Instagram et testez la connexion en direct.",
      "integ.igGraph": "Utiliser Instagram Graph",
      "integ.testFb": "Tester Facebook",
      "integ.testIg": "Tester Instagram",
      "integ.aiTitle": "Moteurs IA",
      "integ.aiDesc": "Choisissez comment l'intention client et la correspondance produit sont analysées.",
      "integ.aiProvider": "Fournisseur IA préféré",
      "integ.aiAuto": "Auto (Gemini → OpenAI → Mots-clés)",
      "integ.aiKeyword": "Mots-clés uniquement (Sans API IA)",
      "integ.testGemini": "Tester Gemini",
      "integ.testOpenai": "Tester OpenAI",
      "integ.loadGeminiModels": "Charger mes modèles",
      "integ.geminiModelsHint": "Collez votre clé pour charger automatiquement les modèles Gemini disponibles sur votre compte.",
      "orders.title": "Commandes Clients",
      "orders.desc": "Capturées automatiquement lorsqu'un client envoie son numéro, nom ou adresse.",
      "orders.searchPlaceholder": "Rechercher nom, tél, wilaya...",
      "orders.allStatuses": "Tous les statuts",
      "orders.statusNew": "Nouvelle",
      "orders.statusConfirmed": "Confirmée",
      "orders.statusShipped": "Expédiée",
      "orders.statusCancelled": "Annulée",
      "orders.exportCsv": "Exporter CSV",
      "orders.colTime": "Date",
      "orders.colChannel": "Canal",
      "orders.colCustomer": "Client",
      "orders.colPhone": "Téléphone",
      "orders.colWilaya": "Wilaya / Lieu",
      "orders.colProduct": "Produit",
      "orders.colMessage": "Message",
      "orders.colStatus": "Statut",
      "orders.colActions": "Actions",
      "logs.title": "Journaux d'activité",
      "logs.desc": "Historique en temps réel des webhooks, décisions IA, réponses vocales et erreurs.",
      "logs.clear": "Vider les logs",
      "logs.colTime": "Date",
      "logs.colChannel": "Canal",
      "logs.colAction": "Action",
      "logs.colDetails": "Détails",
      "brand.title": "Marque & Identité White-Label",
      "brand.desc": "Personnalisez le nom de l'assistant, la boutique, la couleur principale et les pages légales Meta.",
      "brand.previewPrivacy": "Aperçu Confidentialité",
      "brand.previewDeletion": "Aperçu Suppression",
      "brand.save": "Enregistrer la marque",
      "brand.agentName": "Nom de l'assistant",
      "brand.storeName": "Nom de la boutique",
      "brand.storeTagline": "Slogan de la boutique",
      "brand.contactEmail": "E-mail de contact",
      "brand.primaryColor": "Couleur d'accent",
      "brand.uiLanguage": "Langue par défaut du tableau",
      "brand.privacyText": "Politique de confidentialité personnalisée (optionnel)",
      "brand.deletionText": "Texte de suppression des données personnalisé (optionnel)",
      "unlock.title": "Console Protégée",
      "unlock.desc": "Entrez votre mot de passe ADMIN_SECRET pour déverrouiller le tableau AY-MA.",
      "unlock.label": "Admin Secret",
      "unlock.submit": "Déverrouiller",
    },
    ar: {
      "nav.overview": "نظرة عامة",
      "nav.simulator": "محاكي المحادثة",
      "nav.checkout": "اطلب الآن",
      "nav.checkoutShort": "اطلب الآن",
      "nav.products": "المنتجات والأسعار",
      "nav.messaging": "الصوت والرسائل",
      "nav.delivery": "التوصيل والأسعار",
      "nav.integrations": "الربط والـ API",
      "nav.orders": "الطلبات والسجلات",
      "nav.users": "العملاء والحسابات",
      "nav.brand": "العلامة التجارية",
      "badge.voice": "الصوت",
      "status.running": "يعمل",
      "status.stopped": "متوقف مؤقتاً",
      "action.pauseAgent": "إيقاف",
      "action.startAgent": "تشغيل",
      "action.pauseAgentFull": "إيقاف المساعد",
      "action.startAgentFull": "تشغيل المساعد",
      "common.privacyPolicy": "سياسة الخصوصية",
      "common.dataDeletion": "حذف البيانات",
      "common.lockSession": "قفل الجلسة",
      "common.saveChanges": "حفظ التغييرات",
      "common.cancel": "إلغاء",
      "common.confirm": "تأكيد",
      "common.copy": "نسخ",
      "common.refresh": "تحديث",
      "common.delete": "حذف",
      "common.edit": "تعديل",
      "common.save": "حفظ",
      "common.reset": "استعادة",
      "common.configure": "إعداد",
      "common.ready": "جاهز",
      "common.needed": "يحتاج إعداد",
      "overview.heroDesc": "مساعد مبيعات ذكي وآلي لرسائل فيسبوك ماسنجر، إنستغرام والتعليقات.",
      "overview.testInSimulator": "تجربة في المحاكي",
      "overview.checklistTitle": "قائمة الجاهزية والتشغيل",
      "overview.checklistDesc": "أكمل هذه الخطوات لكي يبدأ المساعد بالرد التلقائي على فيسبوك وإنستغرام.",
      "overview.backupTitle": "النسخ الاحتياطي والنقل",
      "overview.backupDesc": "قم بتصدير إعدادات متجرك بصيغة JSON أو استيراد نسخة احتياطية أو إعادة الضبط.",
      "overview.includeSecrets": "تضمين مفاتيح الـ API والتوكنات السرية في التصدير",
      "overview.exportJson": "تصدير الإعدادات JSON",
      "overview.importJson": "استيراد الإعدادات JSON",
      "overview.resetDefaults": "إعادة الضبط الافتراضي",
      "kpi.totalOrders": "إجمالي الطلبات",
      "kpi.newOrders": "طلبات جديدة",
      "kpi.priceReplies": "ردود الأسعار",
      "kpi.deliveryReplies": "ردود التوصيل",
      "kpi.commentReplies": "ردود التعليقات",
      "check.publicUrl": "رابط HTTPS عام",
      "check.publicUrlSub": "مطلوب لـ Webhook ميتا وإرسال الملفات الصوتية",
      "check.voice": "الرسالة الصوتية جاهزة",
      "check.voiceSub": "ارفع ملفاً صوتياً أو أضف رابطاً خارجياً للصوت",
      "check.meta": "توكن ميتا (فيسبوك / إنستغرام)",
      "check.metaSub": "اربط صفحة فيسبوك أو حساب إنستغرام",
      "check.ai": "مفتاح الذكاء الاصطناعي (Gemini / OpenAI)",
      "check.aiSub": "اختياري لفهم اللهجة الجزائرية والأسئلة الشائعة بذكاء",
      "check.products": "كتالوج المنتجات",
      "check.productsSub": "منتج واحد نشط على الأقل مع سعر محدد",
      "sim.title": "محاكي المحادثة المباشر",
      "sim.desc": "اختبر كيف يفهم AY-MA الرسائل، يطابق المنتجات، يحسب التوصيل ويرسل الصوتيات بدون مراسلة العملاء الفعليين.",
      "sim.channel": "القناة",
      "sim.gender": "الجنس",
      "sim.genderAuto": "تلقائي",
      "sim.genderMale": "ذكر",
      "sim.genderFemale": "أنثى",
      "sim.voiceMode": "الرد الصوتي",
      "sim.voiceDefault": "الإعداد المحفوظ",
      "sim.voiceAiFemale": "صوت ذكاء اصطناعي بالدارجة (أنثى)",
      "sim.voiceAiMale": "صوت ذكاء اصطناعي بالدارجة (رجل)",
      "sim.voiceStatic": "ملف صوتي مرفوع",
      "sim.voiceTextOnly": "نص فقط",
      "sim.reset": "تصفير المحادثة",
      "sim.quickTest": "اختبارات سريعة:",
      "sim.inputPlaceholder": "اكتب رسالتك هنا...",
      "sim.send": "إرسال",
      "sim.sendVoiceTest": "ملف صوتي",
      "sim.micBtn": "مايك",
      "sim.stopMicBtn": "إيقاف",
      "sim.audioTooltip": "رفع ملف صوتي لتجربة فهم الفوكال",
      "sim.recording": "جاري تسجيل رسالة صوتية…",
      "sim.cancelRec": "✕ إلغاء",
      "sim.stopSendRec": "⏹ إيقاف وإرسال",
      "sim.empty": "أرسل رسالة تجريبية أو اضغط على أحد الأزرار السريعة أعلاه لبدء المحاكاة.",
      "sim.guestBannerTitle": "🚀 جرّب AY-MA مباشرة!",
      "sim.guestBannerSub": "أرسل رسالة نصية أو صوتية أدناه. جاهز للحصول على حساب متجرك؟",
      "sim.welcomeTitle": "جرّب مساعد المبيعات الذكي مباشرة",
      "sim.welcomeSub": "أرسل رسالة أو فوكال بالدارجة، العربية، الفرنسية أو الإنجليزية لمعاينة الردود الفورية، أسعار التوصيل لـ 58 ولاية ومكتب DHD، وتتبع الطلبات.",
      "sim.capLang": "🗣️ دارجة · فرنسية · إنجليزية",
      "sim.capVoice": "🎙️ رسائل صوتية",
      "sim.capDelivery": "🚚 58 ولاية + DHD Stop Desk",
      "sim.capTracking": "📦 تتبع الطلبات",
      "sim.starterLabel": "جرّب أحد هذه السيناريوهات:",
      "sim.thinking": "جاري التحليل ومراجعة الكتالوج...",
      "sim.listening": "جاري الاستماع وتحليل الفوكال...",
      "sim.copyReply": "نسخ",
      "sim.copied": "تم النسخ",
      "sim.voiceReplyBadge": "🎙️ رد صوتي",
      "sim.viewScript": "النص المنطوق",
      "sim.silentReply": "(لم يُرسل رد — بقي المساعد صامتاً)",
      "sim.inspectorTitle": "محلل قرار الذكاء الاصطناعي",
      "sim.inspectorEmpty": "أرسل رسالة لعرض النية المكتشفة، المنتج المطابق، ذاكرة المحادثة والمحرك.",
      "sim.inspIntent": "النية / الإجراء",
      "sim.inspProduct": "المنتج المطابق",
      "sim.inspMemory": "ذاكرة السياق",
      "sim.inspProvider": "محرك الذكاء الاصطناعي",
      "sim.inspVoiceHeard": "ما سُمع في الفوكال",
      "sim.inspReason": "قرار الرد",
      "vl.title": "الاستماع لرسائل الصوت (فهم فوكال العميل)",
      "vl.desc": "يستمع تلقائياً للرسائل الصوتية على ماسنجر وإنستغرام ويجيب عليها. إذا لم يفهم يطلب بلطف التوضيح مرة واحدة، وإذا لم يفهم مجدداً يصمت تلقائياً.",
      "vl.enabled": "تفعيل الاستماع للفوكال",
      "vl.unclearMode": "صيغة طلب التوضيح (المرة الأولى فقط)",
      "vl.smartRuleHint": "في المرة الثانية المتتالية إذا بقي الصوت غير واضح، يصمت المساعد تلقائياً ليتدخل الدعم.",
      "vl.unclearText": "نص طلب التوضيح اللطيف الافتراضي",
      "products.pricingTitle": "إعدادات العملة والعرض",
      "products.pricingDesc": "اضبط تسمية العملة وخيار عرض السعر بالألف الجزائري.",
      "products.currencyLabel": "اسم العملة (لاتيني)",
      "products.currencyArabic": "اسم العملة (عربي)",
      "products.enableAlf": "تفعيل العرض بـ «ألف»",
      "products.enableAlfHint": "يعرض مثلاً (250 ألف) بجانب 2500 دج",
      "products.catalogTitle": "كتالوج المنتجات",
      "products.catalogDesc": "أضف منتجاً أو عدة منتجات مع كلمات مفتاحية ونص رد وملف صوتي خاص بكل منتج.",
      "products.addProduct": "إضافة منتج",
      "products.name": "اسم المنتج",
      "products.price": "السعر",
      "products.variants": "الأنواع / الألوان / المقاسات",
      "products.keywords": "كلمات البحث (مفصولة بفاصلة)",
      "products.description": "وصف مختصر",
      "products.customReply": "نص رد السعر المخصص (اختياري — يتجاوز القالب العام)",
      "products.voiceFile": "الملف الصوتي للمنتج (اختياري)",
      "products.voiceUrl": "رابط الصوت للمنتج (اختياري)",
      "products.active": "نشط في الكتالوج",
      "products.isDefault": "المنتج الافتراضي",
      "products.saveProduct": "حفظ المنتج",
      "messaging.heading": "مكتبة الصوتيات والردود التلقائية",
      "messaging.subheading": "أدر الملفات الصوتية، القنوات، الرد على التعليقات وإعدادات الذكاء الاصطناعي.",
      "messaging.saveAll": "حفظ إعدادات المراسلة",
      "messaging.voiceLibrary": "مكتبة الصوتيات",
      "messaging.voiceLibraryDesc": "ارفع ملفات MP3 أو OGG أو M4A أو AAC أو WAV أو OPUS (بحد أقصى 25MB).",
      "messaging.dropHint": "اسحب وأفلت الملف الصوتي هنا، أو",
      "messaging.chooseFile": "اختر ملفاً صوتياً",
      "messaging.externalVoiceUrl": "رابط صوت خارجي (اختياري)",
      "messaging.externalVoiceHint": "عند التحديد، يرسل ميتا هذا الرابط مباشرة بدلاً من الملفات المحلية.",
      "messaging.flowTitle": "مسار الرد والقنوات",
      "messaging.flowDesc": "فعّل القنوات، ترتيب الإرسال وفترة التهدئة.",
      "messaging.sendOrder": "ترتيب الإرسال",
      "messaging.sendOrderTextVoice": "النص ثم الصوت",
      "messaging.sendOrderVoiceText": "الصوت ثم النص",
      "messaging.sendOrderTextOnly": "نص فقط",
      "messaging.sendOrderVoiceOnly": "صوت فقط",
      "messaging.priceReplyText": "نص رد السعر الافتراضي",
      "messaging.cooldown": "مهلة عدم التكرار (بالدقائق)",
      "messaging.takeover": "إيقاف البوت عند تدخل بشري (بالدقائق)",
      "messaging.commentsTitle": "أتمتة التعليقات",
      "messaging.commentsDesc": "الرد التلقائي على تعليقات المنشورات وإرسال رسالة خاصة بالعرض.",
      "messaging.replyToComments": "الرد التلقائي على التعليقات",
      "messaging.replyToCommentsHint": "رد عام على التعليق + رسالة خاصة",
      "messaging.commentPolling": "فحص التعليقات الدوري في الخلفية",
      "messaging.commentPollingHint": "نظام احتياطي في حال تأخر Webhook التعليقات",
      "messaging.commentReplyText": "نص الرد العام على التعليق",
      "messaging.pollInterval": "فترة الفحص (ثانية، 10 كحد أدنى)",
      "messaging.activateFbWebhook": "تفعيل Webhook تعليقات فيسبوك",
      "messaging.scanCommentsNow": "فحص التعليقات الحديثة الآن",
      "messaging.diagnostics": "التشخيص",
      "messaging.smartAiTitle": "الذكاء الاصطناعي والكلمات المفتاحية",
      "messaging.smartAiDesc": "علّم المساعد معلومات متجرك واضبط الرد على الأسئلة الشائعة والكلمات.",
      "messaging.smartFaq": "الأسئلة الشائعة وحساب الإجمالي",
      "messaging.smartFaqHint": "يحسب السعر الإجمالي (المنتج + التوصيل) ويجيب على استفسارات المتجر",
      "messaging.orderAutoSilence": "صمت تلقائي عند استلام الطلب",
      "messaging.orderAutoSilenceHint": "يوقف البوت فور إرسال العميل رقم الهاتف أو العنوان",
      "messaging.storeKnowledge": "قاعدة معرفة المتجر",
      "messaging.aiSystemPrompt": "تعليمات إضافية للذكاء الاصطناعي (اختياري)",
      "messaging.replyGeneral": "الرد على التحيات العامة",
      "messaging.replyGeneralHint": "يرسل رسالة ترحيب للرسائل غير المتعلقة بالسعر أو التوصيل",
      "messaging.generalReplyText": "نص الترحيب العام",
      "messaging.customPriceKw": "كلمات السعر المخصصة (مفصولة بفاصلة)",
      "messaging.customOrderKw": "كلمات الطلب المخصصة",
      "messaging.ignoreKw": "كلمات يتم تجاهلها",
      "messaging.intentModesTitle": "نوع الرد لكل حالة أساسية (تحكم كامل)",
      "messaging.modeDelivery": "أسعار التوصيل",
      "messaging.modeAskWilaya": "السؤال عن الولاية",
      "messaging.modeSmartFaq": "الأسئلة الشائعة والإجمالي",
      "messaging.modeGeneral": "التحيات العامة",
      "rules.cardTitle": "قواعد الرد المخصصة والسيناريوهات بالذكاء الاصطناعي (تحكم كامل)",
      "rules.cardDesc": "أضف الرسائل والأسئلة التي يجب على الذكاء الاصطناعي الإجابة عليها، واختر (نص فقط أو صوت فقط أو كلاهما) لكل قاعدة، مع تحليل كامل للمحادثة قبل الرد.",
      "rules.analyzeToggle": "تحليل المحادثة قبل الرد",
      "rules.addRule": "إضافة قاعدة رد",
      "rules.modalAdd": "إضافة قاعدة رد",
      "rules.modalEdit": "تعديل قاعدة الرد",
      "rules.name": "اسم القاعدة",
      "rules.enabled": "تفعيل القاعدة",
      "rules.enabledHint": "سيستخدم الذكاء الاصطناعي والكلمات هذه القاعدة",
      "rules.condition": "متى يرد الذكاء الاصطناعي بهذه القاعدة؟ (وصف الحالة)",
      "rules.keywords": "كلمات مفتاحية مساعدة (اختياري، مفصولة بفاصلة)",
      "rules.responseMode": "نوع الرد (تحكم كامل)",
      "rules.modeBoth": "كلاهما (رسالة + صوت)",
      "rules.modeTextOnly": "رسالة نصية فقط",
      "rules.modeVoiceOnly": "رسالة صوتية فقط",
      "rules.sendOrder": "ترتيب الإرسال (عند اختيار كلاهما)",
      "rules.replyText": "نص الرسالة المرسلة (أو الحقائق الأساسية للذكاء الاصطناعي)",
      "rules.voiceSource": "مصدر الصوت",
      "rules.voiceAi": "مولّد الصوت بالدارجة الجزائرية",
      "rules.voiceFile": "ملف صوتي من المكتبة",
      "rules.voiceUrl": "رابط صوت خارجي",
      "rules.voiceGender": "جنس صوت الذكاء الاصطناعي",
      "rules.voiceGenderAuto": "افتراضي (من إعدادات مولّد الصوت)",
      "rules.pickAudioFile": "اختر ملفاً من المكتبة",
      "rules.externalAudioUrl": "رابط الصوت الخارجي",
      "rules.voiceScript": "نص الصوت المخصص (اختياري — اتركه فارغاً ليقرأ الرد المنسق بالدارجة)",
      "rules.aiAdapt": "تحليل المحادثة بالكامل وصياغة الرد بذكاء",
      "rules.aiAdaptHint": "يقرأ الذكاء الاصطناعي سياق الرسائل السابقة (المنتج، الولاية، اللغة) ليعرف ما يقوله بالضبط",
      "rules.saveRule": "حفظ القاعدة",
      "fullAi.title": "الذكاء الاصطناعي يدير كل المحادثة (تحليل السياق ومعلومات المنتج)",
      "fullAi.desc": "عند التفعيل: يحلل الذكاء الاصطناعي المحادثة بالكامل ومعلومات المنتجات (الأسعار، الألوان، التوصيل، تفاصيل المتجر) قبل الرد على كل رسالة.",
      "fullAi.replyWith": "الرد عبر:",
      "fullAi.msgOnly": "💬 رسالة فقط",
      "fullAi.voiceOnly": "🎙️ صوت فقط",
      "fullAi.both": "💬 + 🎙️ كلاهما",
      "vg.title": "مولّد الصوت بالذكاء الاصطناعي (بالدارجة الجزائرية)",
      "vg.desc": "خيار إضافي: يولّد تلقائياً رسالة صوتية طبيعية بالدارجة الجزائرية تذكر المنتج والسعر بدقة بصوت رجل أو امرأة.",
      "vg.activate": "تفعيل",
      "vg.engine": "محرك الصوت",
      "vg.engineAuto": "تلقائي (Azure DZ ← ElevenLabs ← Gemini ← OpenAI)",
      "vg.gender": "جنس الصوت",
      "vg.female": "امرأة",
      "vg.male": "رجل",
      "vg.speaker": "اختر الصوت",
      "vg.tone": "نبرة الدارجة والأسلوب",
      "vg.toneFriendly": "بائع ودود وطبيعي",
      "vg.toneEnergetic": "حماسي وعرض ترويجي",
      "vg.toneCalm": "هادئ وراقي",
      "vg.speed": "سرعة الكلام",
      "vg.customVoiceId": "معرف صوت مخصص / مستنسخ (ElevenLabs)",
      "vg.optimizePron": "نطق الأرقام بالدارجة الجزائرية",
      "vg.optimizePronHint": "يحول 3200 دج إلى نطق دارجة طبيعي (تلت آلاف وميتين دينار / تلت مية وعشرين ألف)",
      "vg.aiPolish": "تحسين اللهجة والتشكيل بالذكاء الاصطناعي",
      "vg.aiPolishHint": "يصيغ النص تلقائياً بالدارجة الجزائرية المنطوقة بشكل طبيعي عبر Gemini/OpenAI",
      "vg.scriptTemplate": "قالب النص المنطوق",
      "vg.testPrice": "سعر التجربة",
      "vg.generateListen": "توليد واستماع",
      "vg.fallbackStatic": "الرجوع للصوت المرفوع إذا تعذر التوليد",
      "integ.ttsTitle": "واجهات API لتوليد الصوت (الدارجة الجزائرية)",
      "integ.ttsDesc": "يوفر Azure Speech أصواتاً جزائرية أصلية (ar-DZ-AminaNeural و ar-DZ-IsmaelNeural). مفاتيح Gemini و OpenAI أعلاه تعمل تلقائياً أيضاً.",
      "delivery.settingsTitle": "إعدادات التوصيل والقوالب",
      "delivery.settingsDesc": "خصص اسم شركة التوصيل، قالب الرد، وصيغة السؤال عن الولاية.",
      "delivery.saveSettings": "حفظ إعدادات التوصيل",
      "delivery.enabled": "تفعيل ردود التوصيل",
      "delivery.enabledHint": "الرد تلقائياً بتسعيرة التوصيل لكل ولاية",
      "delivery.courierName": "شركة التوصيل",
      "delivery.deskUnavailableLabel": "عبارة عدم توفر المكتب",
      "delivery.replyTemplate": "قالب رد التوصيل",
      "delivery.unavailableMessage": "رسالة عدم توفر التوصيل للولاية",
      "delivery.askMale": "سؤال الولاية (مذكر)",
      "delivery.askFemale": "سؤال الولاية (مؤنث)",
      "delivery.askNeutral": "سؤال الولاية (محايد)",
      "delivery.bulkTitle": "تعديل جماعي للأسعار",
      "delivery.bulkDesc": "زيادة/تخفيض جميع الولايات دفعة واحدة أو تحديد سعر موحد.",
      "delivery.deltaHome": "تعديل للمنزل (+/-)",
      "delivery.deltaDesk": "تعديل للمكتب (+/-)",
      "delivery.applyDelta": "تطبيق التعديل",
      "delivery.flatHome": "سعر موحد للمنزل",
      "delivery.flatDesk": "سعر موحد للمكتب",
      "delivery.applyFlat": "تطبيق السعر الموحد",
      "delivery.resetAll": "إعادة ضبط جميع الولايات للافتراضي",
      "delivery.addZoneTitle": "إضافة منطقة توصيل مخصصة",
      "delivery.addZoneDesc": "أضف بلدية أو منطقة جديدة بالإضافة إلى 58 ولاية.",
      "delivery.zoneCode": "رمز المنطقة (مثلاً 59)",
      "delivery.zoneAliases": "الأسماء البديلة (مفصولة بفاصلة)",
      "delivery.zoneNameAr": "الاسم بالعربية",
      "delivery.zoneNameFr": "الاسم بالفرنسية / اللاتينية",
      "delivery.homePrice": "سعر المنزل",
      "delivery.deskPrice": "سعر المكتب (فارغ = غير متوفر)",
      "delivery.addZoneBtn": "+ إضافة المنطقة",
      "delivery.zonesTableTitle": "الولايات ومناطق التوصيل",
      "delivery.zonesTableDesc": "عدّل الأسعار مباشرة واضغط حفظ في أي صف، وشاهد معاينة الرد العربي.",
      "delivery.searchPlaceholder": "ابحث بالولاية أو الرمز...",
      "delivery.filterAll": "كل المناطق",
      "delivery.filterModified": "المعدّلة",
      "delivery.filterCustom": "المخصصة",
      "delivery.filterUnavailable": "غير المتوفرة",
      "delivery.colCode": "الرمز",
      "delivery.colZone": "المنطقة",
      "delivery.colHome": "للمنزل",
      "delivery.colDesk": "للمكتب",
      "delivery.colAvail": "متوفر",
      "delivery.colPreview": "معاينة الرد",
      "delivery.colActions": "إجراءات",
      "integ.heading": "الربط ومفاتيح الـ API",
      "integ.subheading": "اربط فيسبوك ماسنجر وإنستغرام وفعّل محركات Gemini أو OpenAI.",
      "integ.saveAll": "حفظ إعدادات الـ API",
      "integ.webhookTitle": "إعداد الـ Webhook والأمان",
      "integ.webhookDesc": "انسخ رابط الـ Callback ورمز التحقق إلى لوحة مطوري ميتا ← Webhooks.",
      "integ.callbackUrl": "رابط الـ Callback (مكتشف تلقائياً)",
      "integ.verifyToken": "رمز التحقق (Verify Token)",
      "integ.publicBaseUrl": "رابط HTTPS العام",
      "integ.useCurrentHost": "استخدام الرابط الحالي",
      "integ.publicUrlHint": "مطلوب لكي يتمكن إنستغرام وماسنجر من تحميل الملفات الصوتية.",
      "integ.adminSecret": "كلمة مرور لوحة التحكم",
      "integ.adminSecretHint": "يحمي جميع مسارات /api/* بشاشة قفل آمنة.",
      "integ.metaTitle": "Meta Business Suite (FB & IG)",
      "integ.metaDesc": "أدخل توكنات الصفحة وإنستغرام واختبر الاتصال مباشرة.",
      "integ.igGraph": "استخدام Instagram Graph",
      "integ.testFb": "اختبار فيسبوك",
      "integ.testIg": "اختبار إنستغرام",
      "integ.aiTitle": "محركات الذكاء الاصطناعي",
      "integ.aiDesc": "اختر كيفية تحليل نية العميل واللهجة ومطابقة المنتجات.",
      "integ.aiProvider": "مزود الذكاء الاصطناعي المفضل",
      "integ.aiAuto": "تلقائي (Gemini ← OpenAI ← كلمات مفتاحية)",
      "integ.aiKeyword": "كلمات مفتاحية فقط (بدون API)",
      "integ.testGemini": "اختبار Gemini",
      "integ.testOpenai": "اختبار OpenAI",
      "integ.loadGeminiModels": "جلب نماذجي",
      "integ.geminiModelsHint": "الصق مفتاحك لجلب نماذج Gemini المتاحة على حسابك تلقائياً.",
      "orders.title": "طلبات العملاء",
      "orders.desc": "تُسجّل تلقائياً عندما يرسل العميل رقم هاتفه أو اسمه أو عنوانه.",
      "orders.searchPlaceholder": "ابحث بالاسم، الهاتف، الولاية...",
      "orders.allStatuses": "كل الحالات",
      "orders.statusNew": "جديد",
      "orders.statusConfirmed": "مؤكد",
      "orders.statusShipped": "تم الشحن",
      "orders.statusCancelled": "ملغى",
      "orders.exportCsv": "تصدير CSV",
      "orders.colTime": "الوقت",
      "orders.colChannel": "القناة",
      "orders.colCustomer": "العميل",
      "orders.colPhone": "الهاتف",
      "orders.colWilaya": "الولاية / الموقع",
      "orders.colProduct": "المنتج",
      "orders.colMessage": "الرسالة",
      "orders.colStatus": "الحالة",
      "orders.colActions": "إجراءات",
      "logs.title": "سجل النشاط",
      "logs.desc": "سجل مباشر للرسائل الواردة وقرارات الذكاء الاصطناعي والردود الصوتية والأخطاء.",
      "logs.clear": "مسح السجلات",
      "logs.colTime": "الوقت",
      "logs.colChannel": "القناة",
      "logs.colAction": "الإجراء",
      "logs.colDetails": "التفاصيل",
      "brand.title": "العلامة التجارية والهوية",
      "brand.desc": "خصص اسم المساعد، اسم المتجر، اللون الرئيسي وصفحات الخصوصية وحذف البيانات.",
      "brand.previewPrivacy": "معاينة الخصوصية",
      "brand.previewDeletion": "معاينة حذف البيانات",
      "brand.save": "حفظ الهوية",
      "brand.agentName": "اسم المساعد",
      "brand.storeName": "اسم المتجر",
      "brand.storeTagline": "وصف المتجر",
      "brand.contactEmail": "بريد الدعم والتواصل",
      "brand.primaryColor": "لون العلامة الرئيسي",
      "brand.uiLanguage": "لغة لوحة التحكم الافتراضية",
      "brand.privacyText": "نص سياسة الخصوصية المخصص (اختياري)",
      "brand.deletionText": "نص تعليمات حذف البيانات المخصص (اختياري)",
      "unlock.title": "لوحة التحكم محمية",
      "unlock.desc": "أدخل رمز ADMIN_SECRET لفتح لوحة تحكم AY-MA.",
      "unlock.label": "رمز الإدارة (Admin Secret)",
      "unlock.submit": "فتح لوحة التحكم",
    },
  };

  const state = {
    auth: {
      authenticated: false,
      role: "guest",
      canViewIntegrations: false,
      publicDemoEnabled: true,
      hasAdminConfigured: false,
      authEnforced: false,
      user: null,
    },
    publicStore: null,
    communes: [],
    users: [],
    authSetupMode: false,
    status: null,
    config: null,
    voiceCatalog: null,
    vgGender: "female",
    fullAiMode: "both",
    tariffs: [],
    orders: [],
    logs: [],
    knownOrderIds: null,
    unreadOrdersCount: 0,
    orderPollTimer: null,
    activeTab: "tab-simulator",
    lang: localStorage.getItem(STORAGE_LANG) || "en",
    theme: localStorage.getItem(STORAGE_THEME) || "light",
    simMessages: [],
    confirmCallback: null,
  };

  const $ = (id) => document.getElementById(id);

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[m]);
  }

  function hasArabic(text) {
    return /[\u0600-\u06FF]/.test(String(text || ""));
  }

  function getAdminSecret() {
    return localStorage.getItem(STORAGE_SECRET) || "";
  }

  function getAuthToken() {
    return localStorage.getItem(STORAGE_AUTH_TOKEN) || "";
  }

  function setAuthToken(token) {
    if (token) {
      localStorage.setItem(STORAGE_AUTH_TOKEN, token);
    } else {
      localStorage.removeItem(STORAGE_AUTH_TOKEN);
    }
  }

  function showToast(message, type = "info") {
    const container = $("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${type === "success" ? "is-success" : type === "error" ? "is-error" : ""}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3800);
  }

  function openUnlockModal(errorMsg = "", { setupMode = false } = {}) {
    state.authSetupMode = Boolean(setupMode);
    const titleEl = $("unlockModalTitle");
    const descEl = $("unlockModalDesc");
    const submitEl = $("unlockSubmitBtn");
    const setupBox = $("firstTimeAdminSetupBox");
    const userInp = $("loginUsernameInput");

    if (state.authSetupMode) {
      if (titleEl) titleEl.textContent = "🛡️ Create Owner Admin Password";
      if (descEl) descEl.textContent = "Set your Owner Admin password to protect API keys and create customer logins.";
      if (submitEl) submitEl.textContent = "Create Admin Password";
      if (userInp && !userInp.value.trim()) userInp.value = "aymen_barkat";
      if (setupBox) setupBox.classList.add("hidden");
    } else {
      if (titleEl) titleEl.textContent = "Sign In to AY-MA";
      if (descEl) descEl.textContent = "Enter your username and password (or Owner admin secret).";
      if (submitEl) submitEl.textContent = "Sign In";
      if (setupBox) {
        setupBox.classList.toggle("hidden", Boolean(state.auth?.hasAdminConfigured));
      }
    }

    $("unlockModal").classList.remove("hidden");
    const errEl = $("unlockError");
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
    }
    setTimeout(() => {
      if (userInp && !userInp.value.trim()) {
        userInp.focus();
      } else {
        $("unlockSecretInput").focus();
      }
    }, 50);
  }

  function closeUnlockModal() {
    state.authSetupMode = false;
    $("unlockModal").classList.add("hidden");
    $("unlockError").classList.add("hidden");
    $("unlockSecretInput").value = "";
  }

  function openConfirm({ title, message, onConfirm }) {
    $("confirmTitle").textContent = title || t("common.confirm");
    $("confirmMessage").textContent = message || "";
    state.confirmCallback = onConfirm;
    $("confirmModal").classList.remove("hidden");
  }

  function closeConfirm() {
    $("confirmModal").classList.add("hidden");
    state.confirmCallback = null;
  }

  async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    const secret = getAdminSecret();
    const token = getAuthToken();
    if (secret) {
      headers.set("x-admin-secret", secret);
    }
    if (token) {
      headers.set("x-auth-token", token);
      headers.set("Authorization", `Bearer ${token}`);
    }
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    if (!isFormData && options.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      if (!options.silentAuth) {
        openUnlockModal((secret || token) ? "Invalid or expired credentials. Please sign in." : "");
      }
      throw new Error("Unauthorized (401)");
    }
    return res;
  }

  async function apiJson(url, options = {}) {
    const res = await apiFetch(url, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function applyTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    state.theme = next;
    localStorage.setItem(STORAGE_THEME, next);
    document.documentElement.setAttribute("data-theme", next);
    $("themeIconSun").classList.toggle("hidden", next !== "dark");
    $("themeIconMoon").classList.toggle("hidden", next === "dark");
  }

  function applyLanguage(lang) {
    const next = ["en", "fr", "ar"].includes(lang) ? lang : "en";
    state.lang = next;
    localStorage.setItem(STORAGE_LANG, next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";

    document.querySelectorAll("#langSwitcher button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === next);
    });

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) el.setAttribute("placeholder", t(key));
    });

    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      if (key) {
        const txt = t(key);
        el.setAttribute("title", txt);
        el.setAttribute("aria-label", txt);
      }
    });

    const activeNav = document.querySelector(`.nav-item[data-tab="${state.activeTab}"]`);
    if (activeNav) {
      const span = activeNav.querySelector("[data-i18n]");
      if (span) $("topbarTitle").textContent = span.textContent;
    }

    renderStatus();
    renderChecklist();
    renderProducts();
    renderVoiceList();
    renderTariffsTable();
    renderOrdersTable();
    renderLogsTable();
    updateSimOptionsSummary();
    renderSimThread();
    renderSimInspector();
  }

  function applyBrandColor(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(String(hex || ""))) return;
    document.documentElement.style.setProperty("--brand-accent", hex);
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    document.documentElement.style.setProperty("--brand-accent-soft", `rgba(${r}, ${g}, ${b}, 0.12)`);
  }

  function isTabAllowedForRole(tabId) {
    const auth = state.auth || {};
    if (!auth.authenticated || auth.role === "guest") {
      return tabId === "tab-simulator" || tabId === "tab-checkout";
    }
    if (auth.role === "admin") {
      return true;
    }
    if (tabId === "tab-users" || tabId === "tab-checkout" || tabId === "tab-orders") return false;
    if (tabId === "tab-integrations") return Boolean(auth.canViewIntegrations);
    return true;
  }

  function applyAuthVisibility() {
    const auth = state.auth || {};
    const isAuthed = Boolean(auth.authenticated);
    const isAdmin = auth.role === "admin";
    const canSeeInteg = isAdmin || (isAuthed && Boolean(auth.canViewIntegrations));

    document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
      const tab = btn.dataset.tab;
      let visible = false;
      if (!isAuthed) {
        visible = tab === "tab-simulator" || tab === "tab-checkout";
      } else if (tab === "tab-users" || tab === "tab-checkout" || tab === "tab-orders") {
        visible = isAdmin;
      } else if (tab === "tab-integrations") {
        visible = canSeeInteg;
      } else {
        visible = true;
      }
      btn.classList.toggle("hidden", !visible);
    });

    document.querySelectorAll(".js-owner-only-kpi").forEach((el) => {
      el.classList.toggle("hidden", !isAdmin);
    });

    if ($("topbarReadinessPills")) $("topbarReadinessPills").classList.toggle("hidden", !isAuthed);
    if ($("topbarAgentControl")) $("topbarAgentControl").classList.toggle("hidden", !isAuthed);
    if ($("lockSecretBtn")) $("lockSecretBtn").classList.toggle("hidden", !isAuthed);
    if ($("topbarAuthBtn")) $("topbarAuthBtn").classList.toggle("hidden", isAuthed);
    if ($("sidebarSignInBtn")) $("sidebarSignInBtn").classList.toggle("hidden", isAuthed);
    if ($("topbarOrderBtn")) $("topbarOrderBtn").classList.toggle("hidden", isAuthed && !isAdmin);
    if ($("guestOrderBanner")) $("guestOrderBanner").classList.toggle("hidden", isAuthed);
    if ($("mobileNavOverviewBtn")) $("mobileNavOverviewBtn").classList.toggle("hidden", !isAuthed);
    if ($("mobileNavOrderBtn")) $("mobileNavOrderBtn").classList.toggle("hidden", isAuthed);
    if ($("mobileBarSignInBtn")) $("mobileBarSignInBtn").classList.toggle("hidden", isAuthed);
    if ($("mobileBarMenuBtn")) $("mobileBarMenuBtn").classList.toggle("hidden", !isAuthed);

    const pill = $("sidebarAuthPill");
    if (pill) {
      if (!isAuthed) {
        pill.textContent = "Demo Visitor · Free Test";
      } else if (isAdmin) {
        pill.textContent = `🛡️ Owner Admin (${auth.user?.username || "admin"})`;
      } else {
        pill.textContent = `👤 Client: ${auth.user?.displayName || auth.user?.username || "Account"}`;
      }
    }

    if ($("overviewBackupCard")) {
      $("overviewBackupCard").classList.toggle("hidden", !canSeeInteg);
    }

    const chipsWrap = $("simQuickChips");
    if (chipsWrap) {
      const firstChip = chipsWrap.querySelectorAll(".chip-btn")[0];
      const secondChip = chipsWrap.querySelectorAll(".chip-btn")[1];
      if (firstChip && secondChip) {
        if (isAuthed && !isAdmin) {
          const storeLabel = state.config?.brand?.storeName || auth.user?.displayName || "المتجر";
          firstChip.dataset.msg = "معلومات على المنتج";
          firstChip.textContent = `ℹ️ معلومات على ${storeLabel}`;
          secondChip.dataset.msg = "Plus d'infos sur vos produits svp";
          secondChip.textContent = "Infos produit ?";
        } else {
          firstChip.dataset.msg = "معلومات على AY-MA";
          firstChip.textContent = "ℹ️ معلومات على AY-MA";
          secondChip.dataset.msg = "C'est quoi AY-MA ?";
          secondChip.textContent = "C'est quoi AY-MA ?";
        }
      }
    }

    const scopeBanner = $("tenantScopeBanner");
    if (scopeBanner) {
      const isTenant = isAuthed && auth.role === "customer";
      scopeBanner.classList.toggle("hidden", !isTenant);
      const scopeText = $("tenantScopeText");
      if (isTenant && scopeText) {
        const wh = state.status?.scope?.webhookPath || `/webhook/u/${auth.user?.username || ""}`;
        scopeText.textContent = `Account "${auth.user?.username || ""}" is 100% isolated — enter YOUR OWN API keys below. Dedicated Meta Webhook: ${wh}`;
      }
    }

    const simBadge = $("simStoreBadge");
    if (simBadge) {
      const activeStore =
        state.status?.storeName ||
        state.config?.brand?.storeName ||
        state.publicStore?.brand?.storeName ||
        auth.user?.displayName ||
        "AY-MA";
      const activeAgent =
        state.status?.agentName ||
        state.config?.brand?.agentName ||
        state.publicStore?.brand?.agentName ||
        "AY-MA";
      simBadge.textContent = activeStore && activeStore !== activeAgent ? `${activeAgent} · ${activeStore}` : activeAgent;
    }

    if (state.simMessages.length === 0) {
      renderSimThread();
    }

    if (!isTabAllowedForRole(state.activeTab)) {
      switchTab(isAuthed ? "tab-overview" : "tab-simulator");
    }
  }

  function renderUnreadOrdersBadge() {
    const badge = $("ordersUnreadBadge");
    if (!badge) return;
    const count = Number(state.unreadOrdersCount || 0);
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.classList.toggle("hidden", count <= 0);
  }

  function switchTab(tabId) {
    let targetTab = tabId;
    if (!isTabAllowedForRole(targetTab)) {
      targetTab = state.auth?.authenticated ? "tab-overview" : "tab-simulator";
    }
    state.activeTab = targetTab;
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === targetTab);
    });
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const isMatch = btn.dataset.tab === targetTab;
      btn.classList.toggle("active", isMatch);
      if (isMatch) {
        const span = btn.querySelector("[data-i18n]");
        if (span) $("topbarTitle").textContent = span.textContent;
      }
    });
    document.querySelectorAll("#mobileBottomBar [data-mobile-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mobileTab === targetTab);
    });
    closeMobileSidebar();
    if (targetTab === "tab-checkout") {
      updateCheckoutSummary();
    }
    if (targetTab === "tab-delivery" && state.tariffs.length === 0) {
      loadTariffs().catch(() => {});
    }
    if (targetTab === "tab-orders") {
      state.unreadOrdersCount = 0;
      renderUnreadOrdersBadge();
      loadOrdersAndLogs().catch(() => {});
    }
    if (targetTab === "tab-users" && state.auth?.role === "admin") {
      loadUsers().catch(() => {});
    }
  }

  function closeMobileSidebar() {
    $("sidebar").classList.remove("open");
    $("sidebarBackdrop").classList.remove("open");
  }

  function setupEyeToggles() {
    document.querySelectorAll("[data-toggle-eye]").forEach((btn) => {
      btn.innerHTML = EYE_OPEN_SVG;
      btn.addEventListener("click", () => {
        const input = $(btn.dataset.toggleEye);
        if (!input) return;
        const showing = input.type === "text";
        input.type = showing ? "password" : "text";
        btn.innerHTML = showing ? EYE_OPEN_SVG : EYE_CLOSED_SVG;
      });
    });
  }

  function setupVariableChips() {
    document.querySelectorAll(".var-chips").forEach((group) => {
      const targetId = group.dataset.target;
      group.querySelectorAll(".var-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const input = $(targetId);
          if (!input) return;
          const token = chip.dataset.var || "";
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? input.value.length;
          input.value = input.value.slice(0, start) + token + input.value.slice(end);
          input.focus();
          const pos = start + token.length;
          input.setSelectionRange(pos, pos);
        });
      });
    });
  }

  // Renderers
  function renderStatus() {
    const s = state.status;
    if (!s) return;

    const running = s.enabled !== false;
    const statusLabel = running ? t("status.running") : t("status.stopped");
    const toggleLabel = running ? t("action.pauseAgent") : t("action.startAgent");
    const toggleFull = running ? t("action.pauseAgentFull") : t("action.startAgentFull");

    $("agentStatusPill").className = `status-pill ${running ? "is-running" : "is-stopped"}`;
    $("agentStatusText").textContent = statusLabel;
    $("agentToggleLabel").textContent = toggleLabel;
    $("agentToggleIcon").innerHTML = running
      ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
      : '<polygon points="5 3 19 12 5 21 5 3"/>';

    $("heroStatusBadge").className = `status-pill ${running ? "is-running" : "is-stopped"}`;
    $("heroStatusLabel").textContent = statusLabel;
    $("heroToggleLabel").textContent = toggleFull;

    const agentName = s.agentName || "AY-MA";
    const storeName = s.storeName || "My Store";
    $("sidebarAgentName").textContent = agentName;
    $("sidebarStoreName").textContent = storeName;
    $("heroAgentName").textContent = agentName;
    $("heroStoreName").textContent = storeName;
    if ($("simStoreBadge")) {
      $("simStoreBadge").textContent = storeName && storeName !== agentName ? `${agentName} · ${storeName}` : agentName;
    }

    if (state.config?.brand?.storeTagline) {
      $("heroTagline").textContent = state.config.brand.storeTagline;
    } else {
      $("heroTagline").textContent = t("overview.heroDesc");
    }

    // Mini readiness badges
    $("badgeVoice").className = `mini-badge ${s.voice?.ready ? "is-ok" : "is-warn"}`;
    $("badgeFacebook").className = `mini-badge ${s.integrations?.facebookTokenConfigured ? "is-ok" : "is-warn"}`;
    $("badgeInstagram").className = `mini-badge ${s.integrations?.instagramTokenConfigured ? "is-ok" : "is-warn"}`;
    const hasAi = s.integrations?.geminiConfigured || s.integrations?.openaiConfigured;
    $("badgeAi").className = `mini-badge ${hasAi ? "is-ok" : ""}`;
    $("badgeAiText").textContent = (s.integrations?.aiProvider || "AI").split(" ")[0].toUpperCase();

    // KPIs
    const stats = s.stats || {};
    $("kpiTotalOrders").textContent = stats.totalOrders ?? 0;
    $("kpiNewOrders").textContent = stats.newOrders ?? 0;
    $("kpiPriceReplies").textContent = stats.priceReplies ?? 0;
    $("kpiDeliveryReplies").textContent = stats.deliveryReplies ?? 0;
    $("kpiCommentReplies").textContent = stats.commentReplies ?? 0;

    // Voice readiness pill in messaging tab
    const voicePill = $("voiceModeIndicator");
    if (voicePill) {
      const ready = Boolean(s.voice?.ready);
      voicePill.className = `pill-badge ${ready ? "is-ok" : "is-warn"}`;
      voicePill.textContent = ready ? `${t("common.ready")} (${s.voice.mode})` : t("common.needed");
    }

    const courierBadge = $("badgeCourierApi");
    if (courierBadge) {
      const ready = Boolean(s.integrations?.courierApiConfigured);
      courierBadge.className = `pill-badge ${ready ? "is-ok" : ""}`;
      courierBadge.textContent = ready ? "Connected" : "Optional";
    }
  }

  const COURIER_PRESET_DEFAULTS = {
    dhd_ecotrack: {
      courierName: "DHD Livraison",
      baseUrl: "https://platform.dhd-dz.com",
      trackingUrlTemplate: "{baseUrl}/api/v1/get/orders?tracking={tracking}",
    },
    yalidine: {
      courierName: "Yalidine Express",
      baseUrl: "https://api.yalidine.app",
      trackingUrlTemplate: "{baseUrl}/v1/parcels/{tracking}",
    },
    zr_express: {
      courierName: "ZR Express",
      baseUrl: "https://procolis.com",
      trackingUrlTemplate: "{baseUrl}/api_v1/lire",
    },
    maystro: {
      courierName: "Maystro Delivery",
      baseUrl: "https://backend.maystro-delivery.com",
      trackingUrlTemplate: "{baseUrl}/api/stores/orders/?id={tracking}",
    },
    custom: {
      courierName: "Custom Courier",
      baseUrl: "",
      trackingUrlTemplate: "",
    },
  };

  function renderTrackingCardHtml(tracking) {
    if (!tracking) return "";
    const isCancelled = tracking.statusKey === "cancelled";
    const stepsHtml = (tracking.steps || [])
      .map((st) => {
        const cls =
          st.state === "done"
            ? "is-done"
            : st.state === "active"
            ? "is-active"
            : "is-pending";
        const dotInner = st.state === "done" ? "✓" : "";
        return `
        <div class="track-step ${cls}">
          <div class="track-step-rail">
            <span class="track-step-dot">${dotInner}</span>
            <span class="track-step-line"></span>
          </div>
          <div>
            <div class="track-step-label">${escapeHtml(st.label || "")}</div>
            <div class="track-step-time">${escapeHtml(st.time || "")}</div>
          </div>
        </div>`;
      })
      .join("");

    const prod = tracking.product || {};
    const imgHtml = prod.imageUrl
      ? `<img src="${escapeHtml(prod.imageUrl)}" alt="${escapeHtml(prod.name || "Product")}" />`
      : `<span class="tracking-prod-fallback" aria-hidden="true">📦</span>`;

    return `
    <div class="tracking-card ${isCancelled ? "is-cancelled" : ""}" dir="ltr">
      <div class="tracking-card-head">
        <div class="tracking-head-icon">${isCancelled ? "⚠️" : tracking.statusKey === "delivered" ? "🎉" : "🚚"}</div>
        <div>
          <div class="tracking-head-title">${escapeHtml(tracking.statusTitle || "In Transit")}</div>
          <div class="tracking-head-sub">${escapeHtml(tracking.statusSubtitle || "Your order is on the way.")} ${tracking.trackingNumber ? `<span class="mono">${escapeHtml(tracking.trackingNumber)}</span>` : ""}</div>
        </div>
      </div>
      <div class="tracking-card-grid">
        <div class="tracking-timeline">${stepsHtml}</div>
        <div class="tracking-product-box">
          <div class="tracking-prod-img-wrap">${imgHtml}</div>
          <div class="tracking-prod-name">${escapeHtml(prod.name || "Order Item")}</div>
          <div class="tracking-prod-meta">${escapeHtml(prod.variant || "Standard")}<br/>Qty: ${escapeHtml(String(prod.qty || 1))}</div>
          <div class="tracking-prod-price">${escapeHtml(prod.formattedPrice || "")}</div>
        </div>
      </div>
      <div class="tracking-card-footer">
        <div>${escapeHtml(tracking.etaText || "")}</div>
        <span class="tracking-card-time">${escapeHtml(tracking.footerTime || "")}</span>
      </div>
    </div>`;
  }

  function renderChecklist() {
    const container = $("readinessChecklist");
    if (!container || !state.status) return;
    const s = state.status;
    const integ = s.integrations || {};
    const products = state.config?.products || [];
    const hasProduct = products.some((p) => p.active !== false && Number(p.price) > 0);

    const canSeeInteg =
      state.auth?.role === "admin" || Boolean(state.auth?.canViewIntegrations);

    const allItems = [
      {
        ok: Boolean(integ.publicBaseUrlConfigured),
        title: t("check.publicUrl"),
        sub: t("check.publicUrlSub"),
        tab: "tab-integrations",
        requiresInteg: true,
      },
      {
        ok: Boolean(s.voice?.ready),
        title: t("check.voice"),
        sub: t("check.voiceSub"),
        tab: "tab-messaging",
        requiresInteg: false,
      },
      {
        ok: Boolean(integ.facebookTokenConfigured || integ.instagramTokenConfigured),
        title: t("check.meta"),
        sub: t("check.metaSub"),
        tab: "tab-integrations",
        requiresInteg: true,
      },
      {
        ok: Boolean(integ.geminiConfigured || integ.openaiConfigured),
        title: t("check.ai"),
        sub: t("check.aiSub"),
        tab: "tab-integrations",
        requiresInteg: true,
      },
      {
        ok: hasProduct,
        title: t("check.products"),
        sub: t("check.productsSub"),
        tab: "tab-products",
        requiresInteg: false,
      },
    ];
    const items = allItems.filter((item) => !item.requiresInteg || canSeeInteg);

    const readyCount = items.filter((i) => i.ok).length;
    const scoreEl = $("readinessScore");
    scoreEl.textContent = `${readyCount}/${items.length}`;
    scoreEl.className = `pill-badge ${readyCount === items.length ? "is-ok" : "is-warn"}`;

    container.innerHTML = items
      .map(
        (item) => `
      <div class="checklist-item">
        <div class="checklist-left">
          <span class="check-icon ${item.ok ? "ready" : "pending"}">${item.ok ? "✓" : "!"}</span>
          <div class="checklist-text">
            <span class="checklist-title">${escapeHtml(item.title)}</span>
            <span class="checklist-sub">${escapeHtml(item.sub)}</span>
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-jump="${item.tab}">
          ${escapeHtml(item.ok ? t("common.ready") : t("common.configure"))}
        </button>
      </div>`
      )
      .join("");

    container.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.jump));
    });
  }

  function populateConfigForms() {
    const cfg = state.config;
    if (!cfg) return;

    // Pricing
    $("pricingCurrencyLabel").value = cfg.pricing?.currencyLabel || "DA";
    $("pricingCurrencyArabic").value = cfg.pricing?.currencyArabic || "دج";
    $("pricingEnableAlfDisplay").checked = cfg.pricing?.enableAlfDisplay !== false;

    // Messaging & Channels
    $("chanFacebook").checked = cfg.channels?.facebook !== false;
    $("chanInstagram").checked = cfg.channels?.instagram !== false;
    $("msgVoiceUrl").value = cfg.messaging?.voiceUrl || "";
    $("msgSendOrder").value = cfg.messaging?.sendOrder || "text_then_voice";
    $("msgPriceReplyText").value = cfg.messaging?.priceReplyText || "";
    $("msgCooldownMinutes").value = cfg.messaging?.replyCooldownMinutes ?? 1440;
    $("msgTakeoverMinutes").value = cfg.messaging?.humanTakeoverMinutes ?? 30;
    $("msgReplyToComments").checked = cfg.messaging?.replyToComments !== false;
    $("msgCommentReplyText").value = cfg.messaging?.commentReplyText || "";
    $("msgCommentPollingEnabled").checked = cfg.messaging?.commentPollingEnabled !== false;
    $("msgCommentPollIntervalSeconds").value = cfg.messaging?.commentPollIntervalSeconds ?? 45;
    $("msgSmartFaqReplies").checked = cfg.messaging?.smartFaqReplies !== false;
    $("msgOrderAutoSilence").checked = cfg.messaging?.orderAutoSilence !== false;
    $("msgStoreKnowledge").value = cfg.messaging?.storeKnowledge || "";
    $("msgAiSystemPrompt").value = cfg.messaging?.aiSystemPrompt || "";
    $("msgReplyToGeneral").checked = cfg.messaging?.replyToGeneralMessages === true;
    $("msgGeneralReplyText").value = cfg.messaging?.generalReplyText || "";
    $("msgCustomPriceKeywords").value = (cfg.messaging?.customPriceKeywords || []).join(", ");
    $("msgCustomOrderKeywords").value = (cfg.messaging?.customOrderKeywords || []).join(", ");
    $("msgIgnoreKeywords").value = (cfg.messaging?.ignoreKeywords || []).join(", ");
    if ($("msgAnalyzeBeforeReply")) {
      $("msgAnalyzeBeforeReply").checked = cfg.messaging?.analyzeBeforeReply !== false;
    }
    const im = cfg.messaging?.intentModes || {};
    if ($("intentModeDelivery")) $("intentModeDelivery").value = im.deliveryTariff || "text_only";
    if ($("intentModeAskWilaya")) $("intentModeAskWilaya").value = im.askWilaya || "text_only";
    if ($("intentModeSmartFaq")) $("intentModeSmartFaq").value = im.smartFaq || "text_only";
    if ($("intentModeGeneral")) $("intentModeGeneral").value = im.generalReply || "text_only";
    const vl = cfg.messaging?.voiceListener || {};
    if ($("vlEnabled")) $("vlEnabled").checked = vl.enabled !== false;
    if ($("vlUnclearResponseMode")) {
      $("vlUnclearResponseMode").value = vl.unclearResponseMode || "text_only";
    }
    if ($("vlUnclearReplyText")) {
      $("vlUnclearReplyText").value = vl.unclearReplyText || "";
    }
    const fullAi = cfg.messaging?.fullAiManager || {};
    if ($("fullAiEnabled")) $("fullAiEnabled").checked = fullAi.enabled === true;
    state.fullAiMode = ["text_only", "voice_only", "both"].includes(fullAi.responseMode)
      ? fullAi.responseMode
      : "both";
    updateFullAiModeButtons();

    // Voice Generator
    const vg = cfg.messaging?.voiceGenerator || {};
    $("vgEnabled").checked = vg.enabled === true;
    $("vgProvider").value = vg.provider || "auto";
    state.vgGender = vg.gender === "male" ? "male" : "female";
    updateVgGenderButtons();
    $("vgCustomVoiceId").value = vg.customVoiceId || "";
    $("vgDarijaTone").value = vg.darijaTone || "friendly_store";
    $("vgSpeakingRate").value = vg.speakingRate || "0%";
    $("vgOptimizeDarija").checked = vg.optimizeDarijaPronunciation !== false;
    $("vgUseAiRewrite").checked = vg.useAiDarijaRewrite !== false;
    $("vgScriptTemplate").value = vg.scriptTemplate || "";
    $("vgFallbackStatic").checked = vg.fallbackToStaticVoice !== false;
    renderVoiceGeneratorOptions(vg.voiceId);
    updateVgProviderBadge();

    // Delivery
    $("delivEnabled").checked = cfg.delivery?.enabled !== false;
    $("delivCourierName").value = cfg.delivery?.courierName || "";
    $("delivDeskUnavailableLabel").value = cfg.delivery?.deskUnavailableLabel || "";
    $("delivUnavailableMessage").value = cfg.delivery?.unavailableMessage || "";
    $("delivReplyTemplate").value = cfg.delivery?.replyTemplate || "";
    $("delivAskMale").value = cfg.delivery?.askPrompts?.male || "";
    $("delivAskFemale").value = cfg.delivery?.askPrompts?.female || "";
    $("delivAskNeutral").value = cfg.delivery?.askPrompts?.neutral || "";

    // Integrations
    const integ = cfg.integrations || {};
    const baseUrl = integ.publicBaseUrl || state.status?.detectedBaseUrl || window.location.origin;
    const webhookPath = state.status?.scope?.webhookPath || "/webhook";
    $("webhookCallbackUrl").value = `${baseUrl.replace(/\/+$/, "")}${webhookPath}`;
    $("integVerifyToken").value = integ.metaVerifyToken || "";
    $("integPublicBaseUrl").value = integ.publicBaseUrl || "";
    $("integAdminSecret").value = integ.adminSecret || "";
    $("integAppSecret").value = integ.metaAppSecret || "";
    $("integPageId").value = integ.metaPageId || "";
    $("integGraphVersion").value = integ.metaGraphApiVersion || "v21.0";
    $("integPageToken").value = integ.metaPageAccessToken || "";
    $("integIgAccountId").value = integ.metaIgAccountId || "";
    $("integIgUseGraph").checked = integ.metaIgUseInstagramGraph === true;
    $("integIgToken").value = integ.metaIgAccessToken || "";
    $("integAiProvider").value = integ.aiProvider || "auto";
    $("integGeminiKey").value = integ.geminiApiKey || "";
    setSelectValueEnsuringOption($("integGeminiModel"), integ.geminiModel || "gemini-3.5-flash-lite");
    setSelectValueEnsuringOption($("integGeminiTtsModel"), integ.geminiTtsModel || "gemini-3.8-flash-tts");
    $("integOpenaiKey").value = integ.openaiApiKey || "";
    $("integOpenaiModel").value = integ.openaiModel || "gpt-4o-mini";
    $("integAzureKey").value = integ.azureSpeechKey || "";
    $("integAzureRegion").value = integ.azureSpeechRegion || "francecentral";
    $("integElevenKey").value = integ.elevenLabsApiKey || "";
    $("integElevenModel").value = integ.elevenLabsModel || "eleven_multilingual_v2";

    const courier = integ.courierApi || {};
    if ($("integCourierEnabled")) $("integCourierEnabled").checked = Boolean(courier.enabled);
    if ($("integCourierAutoNotify")) $("integCourierAutoNotify").checked = courier.autoNotifyCustomer !== false;
    if ($("integCourierProvider")) $("integCourierProvider").value = courier.provider || "dhd_ecotrack";
    if ($("integCourierName")) $("integCourierName").value = courier.courierName || "";
    if ($("integCourierBaseUrl")) {
      const cleanBase = String(courier.baseUrl || "https://platform.dhd-dz.com").replace(
        /^https?:\/\/app\.dhd-dz\.com/i,
        "https://platform.dhd-dz.com"
      );
      $("integCourierBaseUrl").value = cleanBase;
    }
    if ($("integCourierUrlTemplate")) {
      $("integCourierUrlTemplate").value =
        courier.trackingUrlTemplate ||
        COURIER_PRESET_DEFAULTS[courier.provider || "dhd_ecotrack"]?.trackingUrlTemplate ||
        "";
    }
    if ($("integCourierApiId")) $("integCourierApiId").value = courier.apiId || "";
    if ($("integCourierApiToken")) $("integCourierApiToken").value = courier.apiToken || "";

    // Brand
    const brand = cfg.brand || {};
    $("brandAgentName").value = brand.agentName || "AY-MA";
    $("brandStoreName").value = brand.storeName || "";
    $("brandStoreTagline").value = brand.storeTagline || "";
    $("brandContactEmail").value = brand.contactEmail || "";
    const color = /^#[0-9a-fA-F]{6}$/.test(brand.primaryColor || "") ? brand.primaryColor : "#0284c7";
    $("brandPrimaryColor").value = color;
    $("brandPrimaryColorHex").value = color;
    applyBrandColor(color);
    $("brandUiLanguage").value = brand.uiLanguage || "en";
    $("brandPrivacyText").value = brand.privacyPolicyText || "";
    $("brandDataDeletionText").value = brand.dataDeletionText || "";

    // Auth & Public Checkout settings (Owner Admin)
    const authCfg = cfg.auth || {};
    if ($("authHideIntegrations")) $("authHideIntegrations").checked = authCfg.hideIntegrationsForClients !== false;
    if ($("authPublicDemo")) $("authPublicDemo").checked = authCfg.publicDemoEnabled !== false;
    if ($("authBaridiMobWhatsapp")) $("authBaridiMobWhatsapp").value = authCfg.baridiMobWhatsapp || "0652333066";
    if ($("authAdminUsername")) $("authAdminUsername").value = authCfg.adminUsername || "admin";
    if ($("authBaridiMobNote")) $("authBaridiMobNote").value = authCfg.baridiMobNote || "";

    // Order Alerts
    const alertsCfg = cfg.alerts || {};
    if ($("alertTelegramToken")) $("alertTelegramToken").value = alertsCfg.telegramBotToken || "";
    if ($("alertTelegramChatId")) $("alertTelegramChatId").value = alertsCfg.telegramChatId || "";
    if ($("alertWebhookUrl")) $("alertWebhookUrl").value = alertsCfg.webhookUrl || "";
    if ($("alertBrowserSound")) $("alertBrowserSound").checked = alertsCfg.browserSoundEnabled !== false;
  }

  function renderProducts() {
    const grid = $("productsGrid");
    if (!grid || !state.config) return;
    const products = state.config.products || [];
    const currency = state.config.pricing?.currencyLabel || "DA";
    const enableAlf = state.config.pricing?.enableAlfDisplay !== false;

    if (products.length === 0) {
      grid.innerHTML = `<p class="card-desc">No products yet. Click <strong>+ Add Product</strong> to add your own product, price, and keywords.</p>`;
      return;
    }

    grid.innerHTML = products
      .map((p) => {
        const alf = enableAlf ? ` <span class="field-hint">(${Math.round(p.price / 10)} ألف)</span>` : "";
        const keywords = (p.keywords || [])
          .map((k) => `<span class="kw-pill">${escapeHtml(k)}</span>`)
          .join("");
        const voiceBadge = p.voiceUrl
          ? "External URL"
          : p.voiceFile
          ? p.voiceFile
          : "Global voice";
        return `
        <article class="product-card">
          <div class="product-card-top">
            <div>
              <h3 class="product-name">${escapeHtml(p.name)}</h3>
              ${p.variants ? `<div class="field-hint">${escapeHtml(p.variants)}</div>` : ""}
            </div>
            <div class="product-price">${escapeHtml(p.price)} ${escapeHtml(currency)}${alf}</div>
          </div>
          <div class="product-badges">
            ${p.isDefault ? '<span class="pill-badge is-ok">Default</span>' : ""}
            <span class="pill-badge ${p.active !== false ? "" : "is-warn"}">${p.active !== false ? "Active" : "Inactive"}</span>
            <span class="pill-badge">${escapeHtml(voiceBadge)}</span>
          </div>
          ${p.description ? `<p class="card-desc" dir="auto">${escapeHtml(p.description)}</p>` : ""}
          ${keywords ? `<div class="kw-list">${keywords}</div>` : ""}
          <div class="product-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-prod="${escapeHtml(p.id)}">${escapeHtml(t("common.edit"))}</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-del-prod="${escapeHtml(p.id)}">${escapeHtml(t("common.delete"))}</button>
          </div>
        </article>`;
      })
      .join("");

    grid.querySelectorAll("[data-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", () => openProductModal(btn.dataset.editProd));
    });
    grid.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = products.find((p) => p.id === btn.dataset.delProd);
        openConfirm({
          title: t("common.delete"),
          message: `Delete "${prod?.name || "Product"}"?`,
          onConfirm: async () => {
            try {
              const res = await apiJson(`/api/products/${encodeURIComponent(btn.dataset.delProd)}`, {
                method: "DELETE",
              });
              state.config.products = res.products;
              renderProducts();
              renderChecklist();
              showToast("Product deleted", "success");
            } catch (err) {
              showToast(err.message, "error");
            }
          },
        });
      });
    });
  }

  function populateProductVoiceOptions(selected = "") {
    const sel = $("prodVoiceFile");
    const files = state.status?.availableAudioFiles || [];
    const options = ['<option value="">(Use global default)</option>'];
    for (const f of files) {
      options.push(`<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`);
    }
    if (selected && !files.includes(selected)) {
      options.push(`<option value="${escapeHtml(selected)}">${escapeHtml(selected)} (missing)</option>`);
    }
    sel.innerHTML = options.join("");
    sel.value = selected || "";
  }

  function openProductModal(productId = null) {
    const form = $("productForm");
    form.reset();
    const prod = productId
      ? (state.config?.products || []).find((p) => p.id === productId)
      : null;

    $("productModalTitle").textContent = prod ? `${t("common.edit")}: ${prod.name}` : t("products.addProduct");
    $("prodEditId").value = prod ? prod.id : "";
    $("prodName").value = prod ? prod.name : "";
    $("prodPrice").value = prod ? prod.price : state.config?.pricing?.defaultPrice ?? 2500;
    $("prodVariants").value = prod ? prod.variants || "" : "";
    $("prodKeywords").value = prod ? (prod.keywords || []).join(", ") : "";
    $("prodDescription").value = prod ? prod.description || "" : "";
    $("prodPriceReplyText").value = prod ? prod.priceReplyText || "" : "";
    populateProductVoiceOptions(prod ? prod.voiceFile || "" : "");
    $("prodVoiceUrl").value = prod ? prod.voiceUrl || "" : "";
    if ($("prodImageUrl")) $("prodImageUrl").value = prod ? prod.imageUrl || "" : "";
    $("prodActive").checked = prod ? prod.active !== false : true;
    $("prodIsDefault").checked = prod ? Boolean(prod.isDefault) : false;

    $("productModal").classList.remove("hidden");
  }

  function closeProductModal() {
    $("productModal").classList.add("hidden");
  }

  function populateRuleVoiceOptions(selected = "") {
    const sel = $("ruleVoiceFile");
    if (!sel) return;
    const files = state.status?.availableAudioFiles || [];
    const options = ['<option value="">(Global Default Voice File)</option>'];
    for (const f of files) {
      options.push(`<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`);
    }
    if (selected && !files.includes(selected)) {
      options.push(`<option value="${escapeHtml(selected)}">${escapeHtml(selected)} (missing)</option>`);
    }
    sel.innerHTML = options.join("");
    sel.value = selected || "";
  }

  function syncRuleModalVisibility() {
    const mode = $("ruleResponseMode")?.value || "both";
    const source = $("ruleVoiceSource")?.value || "ai_voice";
    const needsVoice = mode !== "text_only";
    const needsText = mode !== "voice_only";

    if ($("ruleSendOrderWrap")) $("ruleSendOrderWrap").classList.toggle("hidden", mode !== "both");
    if ($("ruleReplyTextWrap")) $("ruleReplyTextWrap").classList.toggle("hidden", !needsText);
    if ($("ruleVoiceOptions")) $("ruleVoiceOptions").classList.toggle("hidden", !needsVoice);

    if ($("ruleVoiceGenderWrap")) {
      $("ruleVoiceGenderWrap").classList.toggle("hidden", !needsVoice || source !== "ai_voice");
    }
    if ($("ruleVoiceScriptWrap")) {
      $("ruleVoiceScriptWrap").classList.toggle("hidden", !needsVoice || source !== "ai_voice");
    }
    if ($("ruleVoiceFileWrap")) {
      $("ruleVoiceFileWrap").classList.toggle("hidden", !needsVoice || source !== "uploaded_file");
    }
    if ($("ruleVoiceUrlWrap")) {
      $("ruleVoiceUrlWrap").classList.toggle("hidden", !needsVoice || source !== "external_url");
    }
  }

  function openRuleModal(ruleId = null) {
    const form = $("ruleForm");
    if (!form) return;
    form.reset();
    const rules = state.config?.messaging?.customRules || [];
    const rule = ruleId ? rules.find((r) => r.id === ruleId) : null;

    $("ruleModalTitle").textContent = rule
      ? `${t("common.edit")}: ${rule.name}`
      : t("rules.modalAdd") || "Add Reply Rule";
    $("ruleEditId").value = rule ? rule.id : "";
    $("ruleName").value = rule ? rule.name : "";
    $("ruleEnabled").checked = rule ? rule.enabled !== false : true;
    $("ruleCondition").value = rule ? rule.condition || "" : "";
    $("ruleKeywords").value = rule ? (rule.keywords || []).join(", ") : "";
    $("ruleResponseMode").value = rule ? rule.responseMode || "both" : "both";
    $("ruleSendOrder").value = rule ? rule.sendOrder || "text_then_voice" : "text_then_voice";
    $("ruleReplyText").value = rule ? rule.replyText || "" : "";
    $("ruleVoiceSource").value = rule ? rule.voiceSource || "ai_voice" : "ai_voice";
    $("ruleVoiceGender").value = rule ? rule.voiceGender || "auto" : "auto";
    populateRuleVoiceOptions(rule ? rule.voiceFile || "" : "");
    $("ruleVoiceUrl").value = rule ? rule.voiceUrl || "" : "";
    $("ruleVoiceScript").value = rule ? rule.voiceScript || "" : "";
    $("ruleAiAnalyzeContext").checked = rule ? rule.aiAnalyzeContext !== false : true;

    syncRuleModalVisibility();
    $("ruleModal").classList.remove("hidden");
  }

  function closeRuleModal() {
    if ($("ruleModal")) $("ruleModal").classList.add("hidden");
  }

  async function saveCustomRulesList(nextRules, successMessage = "Reply rules updated") {
    try {
      state.config = await apiJson("/api/config", {
        method: "PUT",
        body: JSON.stringify({
          messaging: {
            customRules: nextRules,
          },
        }),
      });
      renderCustomRules();
      await refreshStatusOnly().catch(() => {});
      showToast(successMessage, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function renderCustomRules() {
    const list = $("customRulesList");
    if (!list || !state.config) return;
    const rules = state.config.messaging?.customRules || [];

    if (rules.length === 0) {
      list.innerHTML = `
      <div class="rules-empty">
        <p class="card-desc">No custom reply rules yet. Add rules for warranty, colors/sizes, delivery time, discounts, or any customer question — and choose Text Only, Voice Only, or Both per rule.</p>
        <div class="btn-row wrap" style="justify-content:center;margin-top:12px;">
          <button type="button" class="btn btn-primary btn-sm" id="emptyAddRuleBtn">+ Add Reply Rule</button>
          <button type="button" class="btn btn-secondary btn-sm" id="seedExampleRulesBtn">+ Load Sample Store Rules</button>
        </div>
      </div>`;
      $("emptyAddRuleBtn")?.addEventListener("click", () => openRuleModal());
      $("seedExampleRulesBtn")?.addEventListener("click", () => {
        const samples = [
          {
            id: `rule_warranty_${Date.now().toString(36)}`,
            name: "Original & Warranty Guarantee",
            enabled: true,
            condition: "Customer asks if the product is original, quality, or warranty / exchange policy",
            keywords: ["original", "garantie", "اصلي", "أصلي", "ضمان", "مليح"],
            responseMode: "both",
            sendOrder: "text_then_voice",
            replyText:
              "أكيد في {storeName} نضمنولك منتج {productName} أصلي 100% بجودة عالية ومعاه ضمان الاستبدال إذا كان فيه أي مشكل.",
            voiceSource: "ai_voice",
            voiceGender: "auto",
            voiceScript:
              "سلام خويا المنتج تاعنا {productName} أصلي مية بالمية ومعاه ضمان التبديل في {storeName}، ما تخممش خلاص!",
            aiAnalyzeContext: true,
          },
          {
            id: `rule_cod_${Date.now().toString(36)}2`,
            name: "Payment & Delivery Time",
            enabled: true,
            condition: "Customer asks how to pay, if payment is cash on delivery, or how many days delivery takes",
            keywords: ["دفع", "استلام", "paiement", "livraison", "شحال يطول", "وقاش يوصل", "دولار"],
            responseMode: "text_only",
            sendOrder: "text_then_voice",
            replyText:
              "الدفع يكون عند الاستلام بعد ما يوصلك الطلب وتفحصه ✅ والتوصيل يستغرق عادةً من 1 إلى 3 أيام حسب الولاية.",
            voiceSource: "ai_voice",
            voiceGender: "auto",
            voiceScript: "",
            aiAnalyzeContext: true,
          },
        ];
        saveCustomRulesList(samples, "Sample reply rules added!");
      });
      return;
    }

    const modeBadgeMap = {
      both: "💬 + 🎙️ Both (Text + Voice)",
      voice_only: "🎙️ Voice Only",
      text_only: "💬 Text Only",
    };

    list.innerHTML = rules
      .map((rule, idx) => {
        const kws = (rule.keywords || [])
          .map((k) => `<span class="kw-pill">${escapeHtml(k)}</span>`)
          .join("");
        const modeLabel = modeBadgeMap[rule.responseMode] || modeBadgeMap.both;
        const voiceDetail =
          rule.responseMode === "text_only"
            ? ""
            : rule.voiceSource === "uploaded_file"
            ? `Audio file: ${rule.voiceFile || "(global default)"}`
            : rule.voiceSource === "external_url"
            ? `Audio URL: ${rule.voiceUrl || "(none)"}`
            : `AI Darija Voice (${rule.voiceGender || "auto"})`;

        return `
        <article class="rule-card ${rule.enabled === false ? "is-disabled" : ""}">
          <div class="product-card-top">
            <div>
              <h3 class="product-name">${escapeHtml(rule.name)}</h3>
              ${rule.condition ? `<div class="field-hint" dir="auto">${escapeHtml(rule.condition)}</div>` : ""}
            </div>
            <span class="pill-badge ${rule.enabled !== false ? "is-ok" : "is-warn"}">${
              rule.enabled !== false ? "Active" : "Paused"
            }</span>
          </div>
          <div class="product-badges">
            <span class="pill-badge">${escapeHtml(modeLabel)}</span>
            ${rule.aiAnalyzeContext !== false ? '<span class="pill-badge">🧠 Context-Aware</span>' : ""}
            ${voiceDetail ? `<span class="pill-badge">${escapeHtml(voiceDetail)}</span>` : ""}
          </div>
          ${kws ? `<div class="kw-list">${kws}</div>` : ""}
          ${rule.replyText && rule.responseMode !== "voice_only" ? `<div class="rule-snippet" dir="auto">${escapeHtml(rule.replyText)}</div>` : ""}
          ${rule.voiceScript && rule.responseMode !== "text_only" && rule.voiceSource === "ai_voice" ? `<div class="field-hint" dir="rtl">🎙️ ${escapeHtml(rule.voiceScript)}</div>` : ""}
          <div class="product-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-rule="${escapeHtml(rule.id)}">${escapeHtml(t("common.edit"))}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-toggle-rule="${escapeHtml(rule.id)}">${rule.enabled !== false ? "Pause" : "Enable"}</button>
            ${idx > 0 ? `<button type="button" class="btn btn-ghost btn-sm" data-move-rule="${escapeHtml(rule.id)}" data-dir="-1" title="Move up">↑</button>` : ""}
            ${idx < rules.length - 1 ? `<button type="button" class="btn btn-ghost btn-sm" data-move-rule="${escapeHtml(rule.id)}" data-dir="1" title="Move down">↓</button>` : ""}
            <button type="button" class="btn btn-danger-outline btn-sm" data-del-rule="${escapeHtml(rule.id)}">${escapeHtml(t("common.delete"))}</button>
          </div>
        </article>`;
      })
      .join("");

    list.querySelectorAll("[data-edit-rule]").forEach((btn) => {
      btn.addEventListener("click", () => openRuleModal(btn.dataset.editRule));
    });
    list.querySelectorAll("[data-toggle-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = rules.map((r) =>
          r.id === btn.dataset.toggleRule ? { ...r, enabled: r.enabled === false } : r
        );
        saveCustomRulesList(next, "Rule status updated");
      });
    });
    list.querySelectorAll("[data-move-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.moveRule;
        const dir = Number(btn.dataset.dir || 0);
        const i = rules.findIndex((r) => r.id === id);
        const target = i + dir;
        if (i < 0 || target < 0 || target >= rules.length) return;
        const next = [...rules];
        const [item] = next.splice(i, 1);
        next.splice(target, 0, item);
        saveCustomRulesList(next, "Rule priority updated");
      });
    });
    list.querySelectorAll("[data-del-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const r = rules.find((item) => item.id === btn.dataset.delRule);
        openConfirm({
          title: t("common.delete"),
          message: `Delete rule "${r?.name || "Rule"}"?`,
          onConfirm: () => {
            const next = rules.filter((item) => item.id !== btn.dataset.delRule);
            saveCustomRulesList(next, "Reply rule deleted");
          },
        });
      });
    });
  }

  function renderVoiceList() {
    const list = $("voiceFilesList");
    if (!list || !state.status) return;
    const files = state.status.availableAudioFiles || [];
    const activeFile = state.config?.messaging?.voiceFile || "";

    if (files.length === 0) {
      list.innerHTML = `<p class="card-desc">No audio files uploaded yet.</p>`;
      return;
    }

    const mediaBase = String(state.status?.scope?.mediaBasePath || "/media").replace(/\/+$/, "");
    list.innerHTML = files
      .map((file) => {
        const isActive = file === activeFile;
        return `
        <div class="voice-file-item">
          <div class="voice-file-head">
            <span class="mono">${escapeHtml(file)}</span>
            <div class="btn-row">
              ${isActive ? '<span class="pill-badge is-ok">Active</span>' : `<button type="button" class="btn btn-secondary btn-sm" data-activate-voice="${escapeHtml(file)}">Set Active</button>`}
              <button type="button" class="btn btn-danger-outline btn-sm" data-delete-voice="${escapeHtml(file)}">${escapeHtml(t("common.delete"))}</button>
            </div>
          </div>
          <audio controls preload="none" src="${escapeHtml(`${mediaBase}/${encodeURIComponent(file)}`)}"></audio>
        </div>`;
      })
      .join("");

    list.querySelectorAll("[data-activate-voice]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const updated = await apiJson("/api/config", {
            method: "PUT",
            body: JSON.stringify({
              messaging: { voiceFile: btn.dataset.activateVoice, voiceUrl: "" },
            }),
          });
          state.config = updated;
          await refreshStatusOnly();
          populateConfigForms();
          renderVoiceList();
          renderChecklist();
          showToast(`Active voice set to ${btn.dataset.activateVoice}`, "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    list.querySelectorAll("[data-delete-voice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fname = btn.dataset.deleteVoice;
        openConfirm({
          title: t("common.delete"),
          message: `Delete audio file "${fname}"?`,
          onConfirm: async () => {
            try {
              await apiJson(`/api/voice/${encodeURIComponent(fname)}`, { method: "DELETE" });
              await loadAll();
              showToast(`Deleted ${fname}`, "success");
            } catch (err) {
              showToast(err.message, "error");
            }
          },
        });
      });
    });
  }

  async function uploadVoiceFile(file) {
    if (!file) return;
    const form = new FormData();
    form.append("voice", file);
    try {
      showToast(`Uploading ${file.name}...`);
      const res = await apiJson("/api/voice?setActive=true", {
        method: "POST",
        body: form,
      });
      state.config = res.config;
      await refreshStatusOnly();
      populateConfigForms();
      renderVoiceList();
      renderChecklist();
      showToast(`Uploaded & activated ${res.filename}`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function renderTariffsTable() {
    const tbody = $("tariffsTableBody");
    if (!tbody) return;
    const search = ($("tariffsSearch").value || "").trim().toLowerCase();
    const filter = $("tariffsFilter").value || "all";

    const filtered = state.tariffs.filter((z) => {
      if (filter === "overridden" && !z.isOverridden) return false;
      if (filter === "custom" && !z.isCustom) return false;
      if (filter === "unavailable" && z.available !== false) return false;
      if (!search) return true;
      const hay = [
        String(z.code),
        z.nameAr || "",
        z.nameFr || "",
        ...(z.aliases || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(search);
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="card-desc">No matching delivery zones found.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((z) => {
        const deskVal = z.deskPrice === null || z.deskPrice === undefined ? "" : z.deskPrice;
        return `
        <tr data-zone-code="${z.code}">
          <td>
            <span class="mono">${z.code}</span>
            ${z.isCustom ? '<div class="pill-badge">Custom</div>' : ""}
            ${z.isOverridden ? '<div class="pill-badge is-warn">Modified</div>' : ""}
          </td>
          <td>
            <div dir="rtl"><strong>${escapeHtml(z.nameAr)}</strong></div>
            <div class="field-hint">${escapeHtml(z.nameFr)}</div>
          </td>
          <td>
            <input type="number" min="0" class="input input-sm tariff-price-input js-home" value="${z.homePrice}" />
          </td>
          <td>
            <input type="number" min="0" class="input input-sm tariff-price-input js-desk" value="${deskVal}" placeholder="N/A" />
          </td>
          <td>
            <input type="checkbox" class="switch js-avail" ${z.available !== false ? "checked" : ""} />
          </td>
          <td>
            <div class="preview-snippet" dir="rtl">${escapeHtml(z.replyText)}</div>
          </td>
          <td>
            <div class="btn-row wrap">
              <button type="button" class="btn btn-primary btn-sm js-save-zone">${escapeHtml(t("common.save"))}</button>
              ${z.isOverridden ? `<button type="button" class="btn btn-secondary btn-sm js-reset-zone">${escapeHtml(t("common.reset"))}</button>` : ""}
              ${z.isCustom ? `<button type="button" class="btn btn-danger-outline btn-sm js-del-zone">${escapeHtml(t("common.delete"))}</button>` : ""}
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("tr[data-zone-code]").forEach((row) => {
      const code = Number(row.dataset.zoneCode);
      row.querySelector(".js-save-zone")?.addEventListener("click", async () => {
        const homePrice = Number(row.querySelector(".js-home").value);
        const deskRaw = row.querySelector(".js-desk").value.trim();
        const available = row.querySelector(".js-avail").checked;
        try {
          await apiJson("/api/tariffs", {
            method: "PUT",
            body: JSON.stringify({
              code,
              homePrice,
              deskPrice: deskRaw === "" ? null : Number(deskRaw),
              available,
            }),
          });
          await loadTariffs();
          showToast(`Saved zone ${code}`, "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      row.querySelector(".js-reset-zone")?.addEventListener("click", async () => {
        try {
          await apiJson("/api/tariffs", {
            method: "PUT",
            body: JSON.stringify({ code, reset: true }),
          });
          await loadTariffs();
          showToast(`Reset zone ${code} to default`, "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      row.querySelector(".js-del-zone")?.addEventListener("click", () => {
        openConfirm({
          title: t("common.delete"),
          message: `Delete custom zone #${code}?`,
          onConfirm: async () => {
            try {
              await apiJson(`/api/tariffs/zones/${code}`, { method: "DELETE" });
              await loadTariffs();
              showToast(`Deleted custom zone ${code}`, "success");
            } catch (err) {
              showToast(err.message, "error");
            }
          },
        });
      });
    });
  }

  let activeTrackingModalState = { order: null, message: "" };

  function openTrackingCardModal({ tracking, message = "", order = null }) {
    if (!tracking) return;
    activeTrackingModalState = { order, message };
    $("trackingStatusBanner").textContent = message || `${tracking.statusTitle}: ${tracking.statusSubtitle}`;
    $("trackingCardModalBody").innerHTML = renderTrackingCardHtml(tracking);
    const canNotify = Boolean(
      order &&
        order.senderId &&
        order.senderId !== "simulator" &&
        (order.channel === "facebook" || order.channel === "instagram")
    );
    $("notifyTrackingCustomerBtn").classList.toggle("hidden", !canNotify);
    $("trackingCardModal").classList.remove("hidden");
  }

  function closeTrackingCardModal() {
    $("trackingCardModal").classList.add("hidden");
  }

  function openOrderModal(order = null) {
    $("orderForm").reset();
    $("orderEditId").value = order ? order.id : "";
    $("orderModalTitle").textContent = order ? `Edit / Track Order` : "Add / Track Order";
    $("orderTrackingInput").value = order ? order.trackingNumber || "" : "";
    $("orderStatusSelect").value = order ? order.status || "confirmed" : "confirmed";
    $("orderCustomerName").value = order ? order.name || "" : "";
    $("orderCustomerPhone").value = order ? order.phone || "" : "";
    $("orderWilayaInput").value = order ? order.wilaya || "" : "";
    const defProd = (state.config?.products || []).find((p) => p.isDefault) || (state.config?.products || [])[0];
    $("orderProductName").value = order ? order.productName || "" : defProd?.name || "";
    $("orderVariantInput").value = order ? order.variant || "" : defProd?.variants || "Standard";
    $("orderQtyInput").value = order?.qty || 1;
    $("orderPriceInput").value =
      order?.price !== undefined && order?.price !== ""
        ? order.price
        : defProd?.price ?? state.config?.pricing?.defaultPrice ?? "";
    $("orderImageUrlInput").value = order ? order.imageUrl || "" : defProd?.imageUrl || "";
    $("orderEtaInput").value = order ? order.etaText || "" : "";
    $("orderModal").classList.remove("hidden");
  }

  function closeOrderModal() {
    $("orderModal").classList.add("hidden");
  }

  function renderOrdersTable() {
    const tbody = $("ordersTableBody");
    if (!tbody) return;
    const search = ($("ordersSearch").value || "").trim().toLowerCase();
    const statusFilter = $("ordersStatusFilter").value || "all";

    const filtered = state.orders.filter((o) => {
      const st = o.status || "new";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!search) return true;
      const hay = [
        o.trackingNumber,
        o.name,
        o.phone,
        o.wilaya,
        o.commune,
        o.location,
        o.paymentMethod,
        o.productName,
        o.rawText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(search);
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" class="card-desc">No orders recorded yet.</td></tr>`;
      return;
    }

    const isOwner = state.auth?.role === "admin";
    tbody.innerHTML = filtered
      .map((o) => {
        const st = o.status || "new";
        const timeStr = o.timestamp ? new Date(o.timestamp).toLocaleString() : "";
        const ch = (o.channel || "dm").toUpperCase();
        const payLabel =
          o.paymentMethod === "baridi_mob"
            ? '<span class="pill-badge is-warn">BaridiMob</span>'
            : o.paymentMethod === "cod"
            ? '<span class="pill-badge is-ok">COD</span>'
            : "";
        const loc = [o.wilaya, o.location || o.commune].filter(Boolean).join(" — ") || "—";
        const trackLabel = o.trackingNumber ? escapeHtml(o.trackingNumber) : "—";
        const makeAcctBtn = isOwner
          ? `<button type="button" class="btn btn-secondary btn-sm js-make-account" title="Create Client Username &amp; Password">👤</button>`
          : "";
        const rawPhone = String(o.phone || "").replace(/\D/g, "");
        const intlPhone = rawPhone.startsWith("0")
          ? `213${rawPhone.slice(1)}`
          : rawPhone.startsWith("213")
          ? rawPhone
          : rawPhone
          ? `213${rawPhone}`
          : "";
        const waBtn = intlPhone
          ? `<a href="https://wa.me/${encodeURIComponent(intlPhone)}" target="_blank" rel="noopener" class="btn-wa-sm" title="Chat with buyer on WhatsApp">💬 WA</a>`
          : "";
        return `
        <tr data-order-id="${escapeHtml(o.id)}">
          <td class="mono">${escapeHtml(timeStr)}</td>
          <td><span class="pill-badge">${escapeHtml(ch)}</span> ${payLabel}</td>
          <td class="mono">${trackLabel}</td>
          <td>${escapeHtml(o.name || "—")}</td>
          <td class="mono">${escapeHtml(o.phone || "—")}</td>
          <td dir="auto">${escapeHtml(loc)}</td>
          <td>${escapeHtml(o.productName || "—")}</td>
          <td dir="auto" title="${escapeHtml(o.rawText || "")}">${escapeHtml((o.rawText || "").slice(0, 40))}${(o.rawText || "").length > 40 ? "…" : ""}</td>
          <td>
            <select class="input input-sm js-order-status">
              <option value="new" ${st === "new" ? "selected" : ""}>${escapeHtml(t("orders.statusNew"))}</option>
              <option value="confirmed" ${st === "confirmed" ? "selected" : ""}>${escapeHtml(t("orders.statusConfirmed"))}</option>
              <option value="shipped" ${st === "shipped" ? "selected" : ""}>${escapeHtml(t("orders.statusShipped"))}</option>
              <option value="out_for_delivery" ${st === "out_for_delivery" ? "selected" : ""}>Out for Delivery</option>
              <option value="delivered" ${st === "delivered" ? "selected" : ""}>Delivered</option>
              <option value="cancelled" ${st === "cancelled" ? "selected" : ""}>${escapeHtml(t("orders.statusCancelled"))}</option>
            </select>
          </td>
          <td>
            <div class="btn-row" style="gap:6px;flex-wrap:nowrap;">
              ${waBtn}
              ${makeAcctBtn}
              <button type="button" class="btn btn-secondary btn-sm js-track-order" title="Check Live Courier Status">📍 Track</button>
              <button type="button" class="btn btn-secondary btn-sm js-edit-order" title="Edit / Add Tracking Code">✏️</button>
              <button type="button" class="btn btn-danger-outline btn-sm js-del-order">${escapeHtml(t("common.delete"))}</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("tr[data-order-id]").forEach((row) => {
      const id = row.dataset.orderId;
      const orderObj = state.orders.find((o) => o.id === id);
      row.querySelector(".js-make-account")?.addEventListener("click", () => {
        if (!orderObj) return;
        const suggestedUser = String(orderObj.name || "client")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 14) || "client";
        const suffix = String(orderObj.phone || "").replace(/\D/g, "").slice(-4) || Math.floor(100 + Math.random() * 900);
        if ($("newUserUsername")) $("newUserUsername").value = `${suggestedUser}_${suffix}`;
        if ($("newUserPassword")) $("newUserPassword").value = `ayma${suffix}`;
        if ($("newUserDisplayName")) $("newUserDisplayName").value = orderObj.name || "";
        if ($("newUserPhone")) $("newUserPhone").value = orderObj.phone || "";
        if ($("newUserNotes")) {
          $("newUserNotes").value = `${orderObj.paymentMethod === "baridi_mob" ? "BaridiMob" : "COD"} - ${orderObj.wilaya || ""}`.trim();
        }
        switchTab("tab-users");
        $("newUserUsername")?.focus();
        showToast("Pre-filled client account from order!", "info");
      });
      row.querySelector(".js-order-status")?.addEventListener("change", async (e) => {
        try {
          await apiJson(`/api/orders/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ status: e.target.value }),
          });
          await loadOrdersAndLogs();
          await refreshStatusOnly();
          showToast("Order status updated", "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
      row.querySelector(".js-edit-order")?.addEventListener("click", () => {
        if (orderObj) openOrderModal(orderObj);
      });
      row.querySelector(".js-track-order")?.addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const prev = btn.textContent;
        btn.disabled = true;
        btn.textContent = "…";
        try {
          const res = await apiJson(`/api/orders/${encodeURIComponent(id)}/track`, {
            method: "POST",
            body: JSON.stringify({}),
          });
          await loadOrdersAndLogs();
          openTrackingCardModal({
            tracking: res.tracking,
            message: res.message,
            order: res.order,
          });
        } catch (err) {
          showToast(err.message, "error");
        } finally {
          btn.disabled = false;
          btn.textContent = prev;
        }
      });
      row.querySelector(".js-del-order")?.addEventListener("click", () => {
        openConfirm({
          title: t("common.delete"),
          message: "Delete this customer order?",
          onConfirm: async () => {
            try {
              await apiJson(`/api/orders/${encodeURIComponent(id)}`, { method: "DELETE" });
              await loadOrdersAndLogs();
              await refreshStatusOnly();
              showToast("Order deleted", "success");
            } catch (err) {
              showToast(err.message, "error");
            }
          },
        });
      });
    });
  }

  function renderLogsTable() {
    const tbody = $("logsTableBody");
    if (!tbody) return;
    if (state.logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="card-desc">No activity logs yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.logs
      .map((l) => {
        const timeStr = l.timestamp ? new Date(l.timestamp).toLocaleString() : "";
        const ch = (l.channel || "system").toUpperCase();
        const detailsParts = [];
        if (l.product) detailsParts.push(`[${l.product}]`);
        if (l.provider) detailsParts.push(`(${l.provider})`);
        if (l.incomingText) detailsParts.push(`"${l.incomingText}"`);
        if (l.reason) detailsParts.push(l.reason);
        if (l.error) detailsParts.push(`Error: ${l.error}`);
        if (l.filename) detailsParts.push(`File: ${l.filename}`);
        const details = detailsParts.join(" · ") || "—";
        const isErr = String(l.action || "").includes("error") || String(l.action || "").includes("failed") || Boolean(l.error);
        return `
        <tr>
          <td class="mono">${escapeHtml(timeStr)}</td>
          <td><span class="pill-badge">${escapeHtml(ch)}</span></td>
          <td><span class="pill-badge ${isErr ? "is-warn" : ""}">${escapeHtml(l.action || "event")}</span></td>
          <td dir="auto">${escapeHtml(details)}</td>
        </tr>`;
      })
      .join("");
  }

  function getActiveSimIdentity() {
    const auth = state.auth || {};
    const isAuthed = Boolean(auth.authenticated);
    const isAdmin = auth.role === "admin";
    const agentName =
      state.status?.agentName ||
      state.config?.brand?.agentName ||
      state.publicStore?.brand?.agentName ||
      "AY-MA";
    const storeName =
      state.status?.storeName ||
      state.config?.brand?.storeName ||
      state.publicStore?.brand?.storeName ||
      auth.user?.displayName ||
      "AY-MA";
    return {
      isAuthed,
      isAdmin,
      isClient: isAuthed && !isAdmin,
      agentName,
      storeName,
    };
  }

  function updateSimOptionsSummary() {
    const summaryEl = $("simOptionsSummary");
    if (!summaryEl) return;
    const chEl = $("simChannel");
    const gEl = $("simGender");
    const vEl = $("simVoiceMode");
    const chLabel = chEl?.value === "facebook" ? "FB" : "IG";
    const gLabel = gEl?.options[gEl.selectedIndex]?.textContent || t("sim.genderAuto");
    const vLabel = vEl?.options[vEl.selectedIndex]?.textContent || t("sim.voiceDefault");
    summaryEl.textContent = `${chLabel} · ${gLabel} · ${vLabel}`;
  }

  function initSimPanelsResponsive() {
    const isMobile = typeof window !== "undefined" && window.innerWidth <= 720;
    const optsPanel = $("simOptionsPanel");
    const optsBtn = $("simOptionsToggleBtn");
    if (optsPanel && optsBtn) {
      const open = !isMobile;
      optsPanel.classList.toggle("is-open", open);
      optsBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    const insp = $("simInspector");
    const inspBtn = $("simInspectorToggleBtn");
    if (insp && inspBtn) {
      const open = !isMobile;
      insp.classList.toggle("is-open", open);
      inspBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }
  }

  function formatSimTime(ts) {
    try {
      const d = ts ? new Date(ts) : new Date();
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  function getStarterPrompts() {
    const { isClient, storeName } = getActiveSimIdentity();
    const lang = state.lang;
    if (isClient) {
      if (lang === "ar") {
        return [
          { title: `ℹ️ معلومات عن ${storeName}`, sub: "اسأل عن المنتجات والخدمات", msg: "معلومات على المنتج" },
          { title: "💰 كم السعر؟", sub: "معاينة رد السعر + الفوكال", msg: "كم السعر؟" },
          { title: "🚚 سعر التوصيل لوهران", sub: "تجربة تسعيرة 58 ولاية و DHD", msg: "سعر التوصيل لوهران" },
          { title: "📦 تتبع الطلبية", sub: "تجربة بطاقة تتبع الشحنة المباشرة", msg: "وين وصلت طلبيتي؟ #UC56831" },
        ];
      }
      if (lang === "fr") {
        return [
          { title: `ℹ️ Infos sur ${storeName}`, sub: "Découvrir vos produits", msg: "Plus d'infos sur vos produits svp" },
          { title: "💰 C'est combien ?", sub: "Tester la réponse prix + audio", msg: "C'est combien ?" },
          { title: "🚚 Livraison à Oran ?", sub: "Tester les tarifs 58 wilayas & DHD", msg: "Prix livraison Oran svp" },
          { title: "📦 Suivre ma commande", sub: "Tester la carte de suivi en direct", msg: "وين وصلت طلبيتي؟ #UC56831" },
        ];
      }
      return [
        { title: `ℹ️ Info about ${storeName}`, sub: "Ask about active products", msg: "More info about your products please" },
        { title: "💰 How much is it?", sub: "Preview price reply + voice note", msg: "How much?" },
        { title: "🚚 Delivery to Oran", sub: "Test 58-wilaya & DHD Stop Desk", msg: "سعر التوصيل لوهران" },
        { title: "📦 Track my order", sub: "Preview live order tracking card", msg: "وين وصلت طلبيتي؟ #UC56831" },
      ];
    }
    if (lang === "ar") {
      return [
        { title: "ℹ️ ما هو AY-MA؟", sub: "تعرف على المزايا والباقة", msg: "معلومات على AY-MA" },
        { title: "💰 كم السعر؟", sub: "معاينة رد السعر بالدارجة + الصوت", msg: "كم السعر؟" },
        { title: "🚚 التوصيل لـ 58 ولاية", sub: "مثال: سعر التوصيل لوهران و DHD", msg: "سعر التوصيل لوهران" },
        { title: "📦 وين وصلت طلبيتي؟", sub: "معاينة بطاقة تتبع الطلبية #UC56831", msg: "وين وصلت طلبيتي؟ #UC56831" },
      ];
    }
    if (lang === "fr") {
      return [
        { title: "ℹ️ C'est quoi AY-MA ?", sub: "Découvrir l'assistant et l'offre", msg: "C'est quoi AY-MA ?" },
        { title: "💰 C'est combien ?", sub: "Tester la réponse prix + note vocale", msg: "C'est combien ?" },
        { title: "🚚 Livraison Oran / 58 wilayas", sub: "Tarifs domicile & DHD Stop Desk", msg: "سعر التوصيل لوهران" },
        { title: "📦 Suivre ma commande", sub: "Tester la carte de suivi #UC56831", msg: "وين وصلت طلبيتي؟ #UC56831" },
      ];
    }
    return [
      { title: "ℹ️ What is AY-MA?", sub: "See how AY-MA presents your offer", msg: "معلومات على AY-MA" },
      { title: "💰 How much?", sub: "Preview price detection + Darija voice", msg: "How much?" },
      { title: "🚚 58-Wilaya & DHD Delivery", sub: "Ask delivery tariff for Oran", msg: "سعر التوصيل لوهران" },
      { title: "📦 Track an Order", sub: "Preview live courier timeline #UC56831", msg: "وين وصلت طلبيتي؟ #UC56831" },
    ];
  }

  function renderSimWelcomeHtml() {
    const { agentName, storeName } = getActiveSimIdentity();
    const starters = getStarterPrompts();
    const badgeLabel = storeName && storeName !== agentName ? `${agentName} · ${storeName}` : agentName;
    const starterHtml = starters
      .map(
        (s) => `
        <button type="button" class="sim-starter-card" data-starter-msg="${escapeHtml(s.msg)}">
          <strong>${escapeHtml(s.title)}</strong>
          <span>${escapeHtml(s.sub)}</span>
        </button>`
      )
      .join("");

    return `
    <div class="sim-welcome">
      <div class="sim-welcome-head">
        <div class="sim-welcome-avatar" aria-hidden="true">🤖</div>
        <div style="min-width:0;">
          <div class="sim-welcome-badges">
            <span class="sim-store-badge">${escapeHtml(badgeLabel)}</span>
          </div>
          <h3 class="sim-welcome-title">${escapeHtml(t("sim.welcomeTitle"))}</h3>
          <p class="sim-welcome-sub">${escapeHtml(t("sim.welcomeSub"))}</p>
        </div>
      </div>
      <div class="sim-cap-pills">
        <span class="sim-cap-pill">${escapeHtml(t("sim.capLang"))}</span>
        <span class="sim-cap-pill">${escapeHtml(t("sim.capVoice"))}</span>
        <span class="sim-cap-pill">${escapeHtml(t("sim.capDelivery"))}</span>
        <span class="sim-cap-pill">${escapeHtml(t("sim.capTracking"))}</span>
      </div>
      <div class="sim-starter-section">
        <span class="sim-starter-label">${escapeHtml(t("sim.starterLabel"))}</span>
        <div class="sim-starter-grid">${starterHtml}</div>
      </div>
    </div>`;
  }

  function inferDecisionIntent(analysis = {}) {
    if (analysis.matchedRule) return `📌 ${analysis.matchedRule}`;
    if (analysis.trackingNumber || analysis.trackingStatus) {
      return `📦 Order Tracking${analysis.trackingNumber ? ` (${analysis.trackingNumber})` : ""}`;
    }
    if (analysis.isPriceInquiry) return "💰 Price Inquiry";
    if (analysis.provider === "order-detector") return "🛒 Order Captured (Silent)";
    if (analysis.provider === "agent-control") return "⏸️ Agent Paused";
    const reasonLower = String(analysis.reason || "").toLowerCase();
    if (reasonLower.includes("matched zone")) return "🚚 Delivery Tariff";
    if (reasonLower.includes("without zone")) return "📍 Ask Wilaya";
    if (reasonLower.includes("unclear")) return "🎙️ Voice Clarification";
    return "💬 Smart Reply";
  }

  function renderSimInspector() {
    const body = $("simInspectorBody");
    const summary = $("simInspectorSummary");
    if (!body || !summary) return;

    const botMsgs = state.simMessages.filter((m) => m.role === "bot" && !m.pending);
    const lastBot = botMsgs[botMsgs.length - 1];
    if (!lastBot) {
      summary.className = "pill-badge";
      summary.textContent = t("common.ready");
      body.innerHTML = `<p class="sim-inspector-empty">${escapeHtml(t("sim.inspectorEmpty"))}</p>`;
      return;
    }

    const a = lastBot.analysis || {};
    const intentLabel = inferDecisionIntent(a);
    const audioStep = (lastBot.replySteps || []).find((st) => st.type === "audio");
    const ttsTag = audioStep?.generated && audioStep?.ttsProvider ? ` + ${audioStep.ttsProvider}` : "";
    const engineLabel = `${a.provider || "rules"}${ttsTag}`;

    summary.className = "pill-badge is-ok";
    summary.textContent = intentLabel;

    const items = [
      { label: t("sim.inspIntent"), val: intentLabel },
      { label: t("sim.inspProduct"), val: a.product || "Default / General" },
    ];
    if (a.contextSummary) {
      items.push({ label: t("sim.inspMemory"), val: a.contextSummary });
    }
    items.push({ label: t("sim.inspProvider"), val: engineLabel });
    if (lastBot.voiceListener?.transcript) {
      items.push({ label: t("sim.inspVoiceHeard"), val: `"${lastBot.voiceListener.transcript}"` });
    }
    if (a.reason) {
      items.push({ label: t("sim.inspReason"), val: a.reason });
    }

    body.innerHTML = `
      <div class="sim-insp-chips">
        ${items
          .map(
            (it) => `
          <div class="sim-insp-item">
            <span class="sim-insp-label">${escapeHtml(it.label)}</span>
            <span class="sim-insp-val" dir="auto">${escapeHtml(it.val)}</span>
          </div>`
          )
          .join("")}
      </div>`;
  }

  function renderSimThread() {
    const thread = $("simChatThread");
    if (!thread) return;
    if (state.simMessages.length === 0) {
      thread.innerHTML = renderSimWelcomeHtml();
      thread.querySelectorAll(".sim-starter-card").forEach((btn) => {
        btn.addEventListener("click", () => sendSimulationMessage(btn.dataset.starterMsg));
      });
      renderSimInspector();
      return;
    }

    thread.innerHTML = state.simMessages
      .map((m, idx) => {
        const timeStr = formatSimTime(m.timestamp);
        const chTag = (m.channel || $("simChannel")?.value || "instagram") === "facebook" ? "FB" : "IG";

        if (m.role === "user") {
          const dir = hasArabic(m.text) ? 'dir="rtl"' : 'dir="auto"';
          const userAudioHtml = m.audioUrl
            ? `<audio controls preload="metadata" src="${escapeHtml(m.audioUrl)}" style="margin-top:6px;max-width:240px;height:32px;display:block;"></audio>`
            : "";
          return `
          <div class="chat-msg is-user">
            <div class="chat-bubble" ${dir}>${escapeHtml(m.text)}${userAudioHtml}</div>
            <div class="chat-msg-footer">
              <span class="chat-channel-pill">${escapeHtml(chTag)}</span>
              ${timeStr ? `<span class="chat-time">${escapeHtml(timeStr)}</span>` : ""}
            </div>
          </div>`;
        }

        if (m.pending) {
          const isVoicePending = m.pendingKind === "voice";
          const indicator = isVoicePending
            ? `<span class="listening-wave" aria-hidden="true"><span></span><span></span><span></span><span></span></span>`
            : `<span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>`;
          const pendingText = isVoicePending ? t("sim.listening") : t("sim.thinking");
          return `
          <div class="chat-msg is-bot">
            <div class="chat-typing-bubble">
              ${indicator}
              <span>${escapeHtml(pendingText)}</span>
            </div>
          </div>`;
        }

        const meta = [];
        if (m.analysis?.provider) meta.push(`<span class="meta-tag">${escapeHtml(m.analysis.provider)}</span>`);
        if (m.analysis?.matchedRule) meta.push(`<span class="meta-tag">📌 ${escapeHtml(m.analysis.matchedRule)}</span>`);
        if (m.analysis?.product) meta.push(`<span class="meta-tag">${escapeHtml(m.analysis.product)}</span>`);
        if (m.analysis?.contextSummary) meta.push(`<span class="meta-tag">🧠 ${escapeHtml(m.analysis.contextSummary)}</span>`);

        const copyParts = [];
        const stepsHtml = (m.replySteps || [])
          .map((step) => {
            if (step.type === "tracking_card" && step.tracking) {
              return renderTrackingCardHtml(step.tracking);
            }
            if (step.type === "audio") {
              if (step.ready && step.previewUrl) {
                const providerNote = step.generated
                  ? `${step.ttsProvider || "tts"}${step.voiceId ? ` · ${step.voiceId}` : ""}`
                  : step.filename || "audio";
                if (step.generatedScript) copyParts.push(step.generatedScript);
                const scriptHtml = step.generatedScript
                  ? `<details class="chat-script-details">
                      <summary>${escapeHtml(t("sim.viewScript"))}</summary>
                      <div class="chat-script-body" dir="auto">${escapeHtml(step.generatedScript)}</div>
                    </details>`
                  : "";
                return `
                <div class="chat-audio-box">
                  <div class="chat-audio-head">
                    <span class="chat-audio-badge">${escapeHtml(t("sim.voiceReplyBadge"))}</span>
                    <span class="chat-audio-provider">${escapeHtml(providerNote)}</span>
                  </div>
                  <audio controls preload="none" src="${escapeHtml(step.previewUrl)}"></audio>
                  ${scriptHtml}
                </div>`;
              }
              const errMsg = step.error
                ? `⚠️ ${step.error}`
                : "⚠️ Voice reply not configured yet (add a TTS API key in APIs & Integrations or upload an audio file).";
              return `<div class="chat-audio-box chat-audio-warn"><span>${escapeHtml(errMsg)}</span></div>`;
            }
            if (step.text) copyParts.push(step.text);
            const dir = hasArabic(step.text) ? 'dir="rtl"' : 'dir="auto"';
            return `<div class="chat-bubble" ${dir}>${escapeHtml(step.text || "")}</div>`;
          })
          .join("");

        const copyText = copyParts.join("\n\n").trim();
        const copyBtnHtml = copyText
          ? `<button type="button" class="chat-copy-btn js-copy-bot-reply" data-msg-idx="${idx}">📋 ${escapeHtml(t("sim.copyReply"))}</button>`
          : "";

        return `
        <div class="chat-msg is-bot">
          ${stepsHtml || `<div class="chat-bubble"><em>${escapeHtml(t("sim.silentReply"))}</em></div>`}
          <div class="chat-msg-footer">
            ${timeStr ? `<span class="chat-time">${escapeHtml(timeStr)}</span>` : ""}
            ${copyBtnHtml}
            ${meta.length ? `<div class="chat-meta">${meta.join("")}</div>` : ""}
          </div>
        </div>`;
      })
      .join("");

    const hasCompletedBotReply = state.simMessages.some(
      (m) => m.role === "bot" && !m.pending
    );
    if (!state.auth?.authenticated && hasCompletedBotReply) {
      const ctaTitle =
        state.lang === "fr"
          ? "Vous aimez AY-MA ? Commandez votre compte !"
          : state.lang === "ar"
          ? "عجبك AY-MA ؟ اطلب حساب متجرك الآن!"
          : "Like how AY-MA replies? Order your store account now!";
      const ctaBtnLabel =
        state.lang === "fr"
          ? "🛒 Commander AY-MA (COD / BaridiMob)"
          : state.lang === "ar"
          ? "🛒 اطلب الآن (الدفع عند الاستلام أو BaridiMob)"
          : "🛒 Order Now (COD / BaridiMob)";
      thread.insertAdjacentHTML(
        "beforeend",
        `<div class="sim-guest-order-cta">
          <div class="sim-guest-order-cta-text">${escapeHtml(ctaTitle)}</div>
          <button type="button" class="btn btn-primary btn-sm js-sim-go-order">${escapeHtml(ctaBtnLabel)}</button>
        </div>`
      );
      thread.querySelector(".js-sim-go-order")?.addEventListener("click", () => {
        switchTab("tab-checkout");
      });
    }

    thread.querySelectorAll(".js-copy-bot-reply").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const msg = state.simMessages[Number(btn.dataset.msgIdx)];
        if (!msg) return;
        const txt = (msg.replySteps || [])
          .map((s) => (s.type === "audio" ? s.generatedScript : s.text))
          .filter(Boolean)
          .join("\n\n")
          .trim();
        if (!txt) return;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(txt);
          }
          btn.classList.add("is-copied");
          btn.textContent = `✓ ${t("sim.copied")}`;
          showToast(t("sim.copied"), "success");
          setTimeout(() => {
            btn.classList.remove("is-copied");
            btn.textContent = `📋 ${t("sim.copyReply")}`;
          }, 1600);
        } catch {
          showToast("Copy unavailable in this browser", "error");
        }
      });
    });

    thread.scrollTop = thread.scrollHeight;
    renderSimInspector();
  }

  // Data loaders
  async function refreshStatusOnly() {
    if (!state.auth?.authenticated) return;
    state.status = await apiJson("/api/status", { silentAuth: true });
    renderStatus();
  }

  async function loadTariffs() {
    const data = await apiJson("/api/tariffs");
    state.tariffs = data.tariffs || [];
    renderTariffsTable();
  }

  function playNewOrderChime() {
    try {
      if (state.config?.alerts?.browserSoundEnabled === false) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [880, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.3);
      });
    } catch {}
  }

  function checkForNewOrders(nextOrders) {
    const list = Array.isArray(nextOrders) ? nextOrders : [];
    if (!(state.knownOrderIds instanceof Set)) {
      state.knownOrderIds = new Set(list.map((o) => o.id));
      return;
    }
    const fresh = list.filter((o) => o.id && !state.knownOrderIds.has(o.id));
    for (const o of list) {
      if (o.id) state.knownOrderIds.add(o.id);
    }
    if (fresh.length === 0) return;

    if (state.activeTab !== "tab-orders") {
      state.unreadOrdersCount = Number(state.unreadOrdersCount || 0) + fresh.length;
      renderUnreadOrdersBadge();
    }

    const latest = fresh[0];
    const summary = `${latest.name || "Customer"} — ${latest.wilaya || latest.phone || latest.productName || "New command"}`;
    playNewOrderChime();
    showToast(`🛒 New Command (${fresh.length}): ${summary}`, "success");

    try {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(`🛒 ${state.config?.brand?.storeName || "AY-MA"} — New Command!`, {
          body: summary,
        });
      }
    } catch {}
  }

  function stopOrderPolling() {
    if (state.orderPollTimer) {
      clearInterval(state.orderPollTimer);
      state.orderPollTimer = null;
    }
  }

  function startOrderPolling() {
    stopOrderPolling();
    if (!state.auth?.authenticated) return;
    state.orderPollTimer = setInterval(async () => {
      if (!state.auth?.authenticated || document.hidden) return;
      try {
        const res = await apiJson("/api/orders", { silentAuth: true });
        const nextOrders = res.orders || [];
        checkForNewOrders(nextOrders);
        state.orders = nextOrders;
        if (state.activeTab === "tab-orders") {
          renderOrdersTable();
        }
      } catch (err) {
        if (String(err?.message || "").includes("401")) {
          stopOrderPolling();
        }
      }
    }, 15000);
  }

  async function loadOrdersAndLogs({ detectNew = false } = {}) {
    const [ordersRes, logsRes] = await Promise.all([
      apiJson("/api/orders"),
      apiJson("/api/logs"),
    ]);
    const nextOrders = ordersRes.orders || [];
    if (detectNew) {
      checkForNewOrders(nextOrders);
    } else {
      state.knownOrderIds = new Set(nextOrders.map((o) => o.id));
    }
    state.orders = nextOrders;
    state.logs = logsRes.logs || [];
    renderOrdersTable();
    renderLogsTable();
  }

  function updateFullAiModeButtons() {
    document.querySelectorAll("#fullAiModePills button").forEach((b) => {
      b.classList.toggle("active", b.dataset.fullMode === state.fullAiMode);
    });
  }

  function updateVgGenderButtons() {
    document.querySelectorAll("#vgGenderPills button").forEach((b) => {
      b.classList.toggle("active", b.dataset.gender === state.vgGender);
    });
  }

  function updateVgProviderBadge() {
    const badge = $("vgProviderBadge");
    if (!badge) return;
    const enabled = $("vgEnabled").checked;
    const providers = state.voiceCatalog?.providers || state.status?.voiceGenerator?.providers || {};
    const anyReady = Object.values(providers).some(Boolean);
    if (!enabled) {
      badge.className = "pill-badge";
      badge.textContent = "Off";
    } else if (anyReady) {
      badge.className = "pill-badge is-ok";
      badge.textContent = "Active";
    } else {
      badge.className = "pill-badge is-warn";
      badge.textContent = "Needs TTS API Key";
    }
  }

  function renderVoiceGeneratorOptions(preferredVoiceId = "") {
    const select = $("vgVoiceId");
    if (!select) return;
    const catalog = state.voiceCatalog?.catalog || {};
    const available = state.voiceCatalog?.providers || {};
    let provider = $("vgProvider").value || "auto";

    if (provider === "auto") {
      if (available.azure) provider = "azure";
      else if (available.elevenlabs) provider = "elevenlabs";
      else if (available.gemini) provider = "gemini";
      else if (available.openai) provider = "openai";
      else provider = "azure";
    }

    const customWrap = $("vgCustomVoiceWrap");
    if (customWrap) {
      customWrap.classList.toggle("hidden", provider !== "elevenlabs" && $("vgProvider").value !== "auto");
    }

    const voices = (catalog[provider]?.voices || []).filter(
      (v) => v.gender === state.vgGender
    );
    const list = voices.length ? voices : catalog[provider]?.voices || [];
    select.innerHTML = list
      .map(
        (v) =>
          `<option value="${escapeHtml(v.id)}">${escapeHtml(v.name)} — ${escapeHtml(v.description)}</option>`
      )
      .join("");

    if (preferredVoiceId && list.some((v) => v.id === preferredVoiceId)) {
      select.value = preferredVoiceId;
    } else if (list[0]) {
      select.value = list[0].id;
    }
  }

  function setSelectValueEnsuringOption(selectEl, val) {
    if (!selectEl) return;
    const clean = String(val || "").trim();
    if (!clean) return;
    const exists = Array.from(selectEl.options).some((opt) => opt.value === clean);
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = clean;
      opt.textContent = clean;
      selectEl.appendChild(opt);
    }
    selectEl.value = clean;
  }

  function populateGeminiModelSelect(selectEl, models, preferredValue) {
    if (!selectEl || !Array.isArray(models) || models.length === 0) return;
    const current = String(preferredValue || selectEl.value || "").trim();
    selectEl.innerHTML = "";
    models.forEach((m) => {
      const opt = document.createElement("option");
      opt.value = m.id;
      const label =
        m.displayName && m.displayName.toLowerCase() !== m.id.toLowerCase()
          ? `${m.id} — ${m.displayName}`
          : m.id;
      opt.textContent = label;
      if (m.description) opt.title = m.description;
      selectEl.appendChild(opt);
    });
    const matched = models.find((m) => m.id === current);
    if (matched) {
      selectEl.value = matched.id;
    } else if (models[0]) {
      selectEl.value = models[0].id;
    }
  }

  let geminiModelsFetchSeq = 0;
  async function fetchGeminiModelsForKey({ silent = false } = {}) {
    const keyInput = $("integGeminiKey");
    const btn = $("loadGeminiModelsBtn");
    const statusEl = $("geminiModelsStatus");
    const apiKey = keyInput ? keyInput.value.trim() : "";
    if (!apiKey) {
      if (!silent) {
        if (statusEl) {
          statusEl.style.color = "var(--danger, #dc2626)";
          statusEl.textContent = "Enter your Gemini API Key first.";
        }
        showToast("Enter your Gemini API Key first", "error");
      }
      return;
    }

    const seq = ++geminiModelsFetchSeq;
    const origBtnText = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Loading...";
    }
    if (statusEl) {
      statusEl.style.color = "";
      statusEl.textContent = "Loading models available on your Gemini API key...";
    }

    try {
      const res = await apiJson("/api/integrations/gemini/models", {
        method: "POST",
        body: JSON.stringify({ geminiApiKey: apiKey }),
      });
      if (seq !== geminiModelsFetchSeq) return;

      const textModels = Array.isArray(res.textModels) ? res.textModels : [];
      const ttsModels = Array.isArray(res.ttsModels) ? res.ttsModels : [];

      if (textModels.length > 0) {
        populateGeminiModelSelect($("integGeminiModel"), textModels, $("integGeminiModel")?.value);
      }
      if (ttsModels.length > 0) {
        populateGeminiModelSelect($("integGeminiTtsModel"), ttsModels, $("integGeminiTtsModel")?.value);
      }

      if (statusEl) {
        statusEl.style.color = "var(--success, #16a34a)";
        statusEl.textContent = `Loaded ${textModels.length} chat & ${ttsModels.length} TTS models from your API key.`;
      }
      if (!silent) {
        showToast(`Loaded ${textModels.length} chat & ${ttsModels.length} TTS Gemini models`, "success");
      }
    } catch (err) {
      if (seq !== geminiModelsFetchSeq) return;
      if (statusEl) {
        statusEl.style.color = "var(--danger, #dc2626)";
        statusEl.textContent = err.message || "Failed to load Gemini models";
      }
      if (!silent) {
        showToast(err.message || "Failed to load Gemini models", "error");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t("integ.loadGeminiModels") || origBtnText || "Load My Models";
      }
    }
  }

  function renderCheckoutForm() {
    const store = state.publicStore || {};
    const products = (store.products && store.products.length ? store.products : state.config?.products) || [];
    const activeProducts = products.filter((p) => p.active !== false);
    const tariffs = (store.tariffs && store.tariffs.length ? store.tariffs : state.tariffs) || [];
    const currency = store.pricing?.currencyLabel || state.config?.pricing?.currencyLabel || "DA";

    const prodSel = $("checkoutProductId");
    if (prodSel) {
      const prev = prodSel.value;
      if (activeProducts.length === 0) {
        prodSel.innerHTML = `<option value="">AY-MA Product — ${state.config?.pricing?.defaultPrice || 0} ${escapeHtml(currency)}</option>`;
      } else {
        prodSel.innerHTML = activeProducts
          .map(
            (p) =>
              `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} — ${escapeHtml(p.price)} ${escapeHtml(currency)}</option>`
          )
          .join("");
        const matchPrev = activeProducts.find((p) => p.id === prev);
        const defProd = activeProducts.find((p) => p.isDefault) || activeProducts[0];
        prodSel.value = (matchPrev || defProd).id;
      }
    }

    const wilayaSel = $("checkoutWilaya");
    if (wilayaSel && tariffs.length > 0) {
      const prevW = wilayaSel.value;
      const sorted = [...tariffs].sort((a, b) => Number(a.code) - Number(b.code));
      wilayaSel.innerHTML = sorted
        .map((z) => {
          const codePad = String(z.code).padStart(2, "0");
          const label = z.nameFr
            ? `${codePad} - ${z.nameFr}${z.nameAr ? ` (${z.nameAr})` : ""}`
            : `${codePad} - ${z.nameAr}`;
          return `<option value="${escapeHtml(String(z.code))}">${escapeHtml(label)}</option>`;
        })
        .join("");
      const matchW = prevW && sorted.find((z) => String(z.code) === String(prevW));
      const algerW = sorted.find((z) => Number(z.code) === 16) || sorted[0];
      wilayaSel.value = String((matchW || algerW).code);
    }

    const waNum = store.checkout?.baridiMobWhatsapp || state.config?.auth?.baridiMobWhatsapp || "0652333066";
    if ($("checkoutWaInline")) $("checkoutWaInline").textContent = waNum;
    if ($("checkoutDirectWaNum")) $("checkoutDirectWaNum").textContent = waNum;
    if ($("checkoutSuccessWaNum")) $("checkoutSuccessWaNum").textContent = waNum;
    if ($("baridiMobNoteText") && store.checkout?.baridiMobNote) {
      $("baridiMobNoteText").textContent = store.checkout.baridiMobNote;
    }
    if ($("checkoutCourierText")) {
      $("checkoutCourierText").textContent =
        store.delivery?.courierName || state.config?.delivery?.courierName || "DHD Livraison";
    }

    updateCheckoutSummary();
  }

  function formatWhatsappIntl(rawNum) {
    const rawWa = String(rawNum || "0652333066").replace(/\D/g, "");
    if (!rawWa) return "213652333066";
    if (rawWa.startsWith("0")) return `213${rawWa.slice(1)}`;
    if (rawWa.startsWith("213")) return rawWa;
    return `213${rawWa}`;
  }

  function renderCheckoutCommunes(wilayaCode, deliveryType) {
    const sel = $("checkoutCommune");
    const hint = $("checkoutCommuneHint");
    if (!sel) return;
    const allForWilaya = (state.communes || []).filter(
      (c) => Number(c.wilayaCode) === Number(wilayaCode)
    );
    const filtered =
      deliveryType === "desk"
        ? allForWilaya.filter((c) => c.hasDhdDesk === true)
        : allForWilaya;

    const prev = sel.value;
    if (filtered.length === 0) {
      sel.innerHTML = `<option value="">${deliveryType === "desk" ? "Aucun DHD Stop Desk dans cette wilaya" : "Sélectionner une commune"}</option>`;
    } else {
      sel.innerHTML = filtered
        .map((c) => {
          const label =
            deliveryType === "desk"
              ? `${c.name}${c.nameAr ? ` (${c.nameAr})` : ""} — DHD Desk`
              : `${c.name}${c.nameAr ? ` (${c.nameAr})` : ""}`;
          return `<option value="${escapeHtml(c.name)}">${escapeHtml(label)}</option>`;
        })
        .join("");
      const stillValid = prev && filtered.some((c) => c.name === prev);
      sel.value = stillValid ? prev : filtered[0].name;
    }

    if (hint) {
      if (deliveryType === "desk") {
        hint.textContent = `${filtered.length} bureau(x) DHD Stop Desk disponible(s)`;
      } else {
        hint.textContent = `${filtered.length} communes disponibles (livraison à domicile)`;
      }
    }
  }

  function updateCheckoutSummary() {
    const store = state.publicStore || {};
    const products = (store.products && store.products.length ? store.products : state.config?.products) || [];
    const tariffs = (store.tariffs && store.tariffs.length ? store.tariffs : state.tariffs) || [];
    const currency = store.pricing?.currencyLabel || state.config?.pricing?.currencyLabel || "DA";
    const deskUnavail = store.delivery?.deskUnavailableLabel || state.config?.delivery?.deskUnavailableLabel || "غير متوفر";
    const deliveryEnabled = store.delivery?.enabled ?? state.config?.delivery?.enabled ?? true;
    const waNum = store.checkout?.baridiMobWhatsapp || state.config?.auth?.baridiMobWhatsapp || "0652333066";

    const payMethod = document.querySelector('input[name="checkoutPaymentMethod"]:checked')?.value || "cod";
    document.querySelectorAll("#checkoutPaymentPills .choice-card").forEach((card) => {
      const inp = card.querySelector("input");
      card.classList.toggle("active", Boolean(inp && inp.checked));
    });

    const isBaridiMob = payMethod === "baridi_mob";
    if ($("baridiMobInfoBanner")) {
      $("baridiMobInfoBanner").classList.toggle("hidden", !isBaridiMob);
    }
    if ($("checkoutCodFieldsWrap")) {
      $("checkoutCodFieldsWrap").classList.toggle("hidden", isBaridiMob);
    }
    ["checkoutName", "checkoutPhone", "checkoutWilaya", "checkoutCommune"].forEach((id) => {
      const el = $(id);
      if (el) el.required = !isBaridiMob;
    });

    if ($("baridiMobDirectWaBtn")) {
      const intlWa = formatWhatsappIntl(waNum);
      const waMsg = [
        "Salam! Je souhaite commander AY-MA avec paiement BaridiMob.",
        "Merci de m'envoyer les informations de paiement BaridiMob.",
      ].join("\n");
      $("baridiMobDirectWaBtn").href = `https://wa.me/${intlWa}?text=${encodeURIComponent(waMsg)}`;
    }
    if (isBaridiMob) return;

    const prodId = $("checkoutProductId")?.value || "";
    const prod = products.find((p) => p.id === prodId) || products.find((p) => p.isDefault) || products[0];
    const unitPrice = Number(prod?.price ?? store.pricing?.defaultPrice ?? state.config?.pricing?.defaultPrice ?? 0);
    const qtyRaw = Number($("checkoutQty")?.value || 1);
    const qty = qtyRaw > 0 ? Math.min(99, Math.round(qtyRaw)) : 1;

    const wilayaCode = Number($("checkoutWilaya")?.value || 16);
    const zone = tariffs.find((z) => Number(z.code) === wilayaCode) || tariffs[0] || null;
    const desksInWilaya = (state.communes || []).filter(
      (c) => Number(c.wilayaCode) === wilayaCode && c.hasDhdDesk === true
    );

    const homeFee = zone && deliveryEnabled ? Number(zone.homePrice || 0) : 0;
    const deskAvailable =
      zone &&
      zone.deskPrice !== null &&
      zone.deskPrice !== undefined &&
      ((state.communes || []).length === 0 || desksInWilaya.length > 0);
    const deskFee = deskAvailable && deliveryEnabled ? Number(zone.deskPrice || 0) : null;

    if ($("checkoutHomeFeeHint")) {
      $("checkoutHomeFeeHint").textContent = deliveryEnabled ? `${homeFee} ${currency}` : `0 ${currency}`;
    }
    if ($("checkoutDeskFeeHint")) {
      $("checkoutDeskFeeHint").textContent = deskAvailable
        ? `${deskFee} ${currency}${desksInWilaya.length ? ` · ${desksInWilaya.length} bureau(x)` : ""}`
        : deskUnavail;
    }

    const deskRadio = document.querySelector('input[name="checkoutDeliveryType"][value="desk"]');
    const homeRadio = document.querySelector('input[name="checkoutDeliveryType"][value="home"]');
    if (deskRadio) {
      deskRadio.disabled = !deskAvailable;
      if (!deskAvailable && deskRadio.checked && homeRadio) {
        homeRadio.checked = true;
      }
    }

    document.querySelectorAll("#checkoutDeliveryPills .choice-card").forEach((card) => {
      const inp = card.querySelector("input");
      card.classList.toggle("active", Boolean(inp && inp.checked));
    });

    const delType = document.querySelector('input[name="checkoutDeliveryType"]:checked')?.value === "desk" ? "desk" : "home";
    renderCheckoutCommunes(wilayaCode, delType);

    const subtotal = unitPrice * qty;
    const activeDelFee = !deliveryEnabled ? 0 : delType === "desk" && deskFee !== null ? deskFee : homeFee;
    const total = subtotal + activeDelFee;

    if ($("checkoutSubtotalText")) $("checkoutSubtotalText").textContent = `${subtotal} ${currency}`;
    if ($("checkoutDeliveryFeeText")) $("checkoutDeliveryFeeText").textContent = `${activeDelFee} ${currency}`;
    if ($("checkoutTotalText")) $("checkoutTotalText").textContent = `${total} ${currency}`;
  }

  async function loadPublicStore() {
    const [store, commRes] = await Promise.all([
      apiJson("/api/public/store", { silentAuth: true }),
      apiJson("/api/public/communes", { silentAuth: true }).catch(() => ({ communes: [] })),
    ]);
    state.publicStore = store;
    state.communes = commRes?.communes || [];
    if (store.brand?.primaryColor) {
      applyBrandColor(store.brand.primaryColor);
    }
    if (!state.auth?.authenticated) {
      if ($("sidebarAgentName") && store.brand?.agentName) {
        $("sidebarAgentName").textContent = store.brand.agentName;
      }
      if ($("sidebarStoreName") && store.brand?.storeName) {
        $("sidebarStoreName").textContent = store.brand.storeName;
      }
      if ($("simStoreBadge") && (store.brand?.agentName || store.brand?.storeName)) {
        const aName = store.brand.agentName || "AY-MA";
        const sName = store.brand.storeName || aName;
        $("simStoreBadge").textContent = sName && sName !== aName ? `${aName} · ${sName}` : aName;
      }
    }
    renderCheckoutForm();
    return store;
  }

  function renderUsersTable() {
    const tbody = $("usersTableBody");
    if (!tbody) return;
    if (!state.users || state.users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="card-desc">No client accounts created yet. Use the form above after receiving an order!</td></tr>`;
      return;
    }

    tbody.innerHTML = state.users
      .map((u) => {
        const lastLoginStr = u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "Never";
        const integBadge = u.canViewIntegrations
          ? '<span class="pill-badge is-ok">Visible</span>'
          : '<span class="pill-badge">Hidden</span>';
        const statusBadge =
          u.active !== false
            ? '<span class="pill-badge is-ok">Active</span>'
            : '<span class="pill-badge is-warn">Paused</span>';
        return `
        <tr data-user-id="${escapeHtml(u.id)}">
          <td class="mono"><strong>${escapeHtml(u.username)}</strong></td>
          <td>
            <div>${escapeHtml(u.displayName || u.username)}</div>
            ${u.notes ? `<div class="field-hint">${escapeHtml(u.notes)}</div>` : ""}
          </td>
          <td class="mono">${escapeHtml(u.phone || "—")}</td>
          <td>
            <button type="button" class="btn btn-secondary btn-sm js-toggle-user-integ" title="Toggle APIs &amp; Integrations visibility">${integBadge}</button>
          </td>
          <td>${statusBadge}</td>
          <td class="mono">${escapeHtml(lastLoginStr)}</td>
          <td>
            <div class="btn-row" style="gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm js-toggle-user-active">${u.active !== false ? "Pause" : "Activate"}</button>
              <button type="button" class="btn btn-secondary btn-sm js-open-reset-pw">🔑 Reset PW</button>
              <button type="button" class="btn btn-danger-outline btn-sm js-del-user">${escapeHtml(t("common.delete"))}</button>
            </div>
            <div class="btn-row js-reset-pw-wrap hidden" style="margin-top:6px;">
              <input type="text" class="input input-sm mono js-reset-pw-input" placeholder="New password (min 6 chars)" style="min-width:160px;" />
              <button type="button" class="btn btn-primary btn-sm js-save-reset-pw">Save</button>
              <button type="button" class="btn btn-ghost btn-sm js-cancel-reset-pw">✕</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll("tr[data-user-id]").forEach((row) => {
      const id = row.dataset.userId;
      const u = state.users.find((x) => x.id === id);
      if (!u) return;

      row.querySelector(".js-toggle-user-integ")?.addEventListener("click", async () => {
        try {
          await apiJson(`/api/users/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ canViewIntegrations: !u.canViewIntegrations }),
          });
          await loadUsers();
          showToast("Client APIs visibility updated", "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      row.querySelector(".js-toggle-user-active")?.addEventListener("click", async () => {
        try {
          await apiJson(`/api/users/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ active: u.active === false }),
          });
          await loadUsers();
          showToast(`Account "${u.username}" ${u.active === false ? "activated" : "paused"}`, "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      const resetWrap = row.querySelector(".js-reset-pw-wrap");
      const resetInp = row.querySelector(".js-reset-pw-input");
      row.querySelector(".js-open-reset-pw")?.addEventListener("click", () => {
        if (!resetWrap) return;
        resetWrap.classList.remove("hidden");
        resetInp?.focus();
      });
      row.querySelector(".js-cancel-reset-pw")?.addEventListener("click", () => {
        if (resetWrap) resetWrap.classList.add("hidden");
        if (resetInp) resetInp.value = "";
      });
      row.querySelector(".js-save-reset-pw")?.addEventListener("click", async () => {
        const nextPw = String(resetInp?.value || "").trim();
        if (nextPw.length < 6) {
          showToast("Password must be at least 6 characters", "error");
          return;
        }
        try {
          await apiJson(`/api/users/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ password: nextPw }),
          });
          if (resetWrap) resetWrap.classList.add("hidden");
          if (resetInp) resetInp.value = "";
          showToast(`Password updated for "${u.username}"`, "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });

      row.querySelector(".js-del-user")?.addEventListener("click", () => {
        openConfirm({
          title: t("common.delete"),
          message: `Delete client account "${u.username}"?`,
          onConfirm: async () => {
            try {
              await apiJson(`/api/users/${encodeURIComponent(id)}`, { method: "DELETE" });
              await loadUsers();
              showToast(`Deleted "${u.username}"`, "success");
            } catch (err) {
              showToast(err.message, "error");
            }
          },
        });
      });
    });
  }

  async function loadUsers() {
    if (state.auth?.role !== "admin") return;
    const res = await apiJson("/api/users", { silentAuth: true });
    state.users = res.users || [];
    renderUsersTable();
  }

  async function loadAll() {
    const [status, config, voiceCatalog] = await Promise.all([
      apiJson("/api/status"),
      apiJson("/api/config"),
      apiJson("/api/voice/catalog").catch(() => null),
    ]);
    state.status = status;
    state.config = config;
    state.voiceCatalog = voiceCatalog;

    if (!localStorage.getItem(STORAGE_LANG) && config.brand?.uiLanguage) {
      state.lang = config.brand.uiLanguage;
    }

    populateConfigForms();
    renderStatus();
    renderChecklist();
    renderProducts();
    renderCustomRules();
    renderVoiceList();
    applyAuthVisibility();
    applyLanguage(state.lang);

    if (state.auth?.canViewIntegrations && config.integrations?.geminiApiKey) {
      fetchGeminiModelsForKey({ silent: true });
    }

    const tasks = [loadTariffs()];
    if (state.auth?.role === "admin") {
      tasks.push(loadOrdersAndLogs().catch(() => {}));
      tasks.push(loadUsers().catch(() => {}));
    }
    await Promise.all(tasks);
    renderCheckoutForm();
    if (state.auth?.role === "admin") {
      startOrderPolling();
    } else {
      stopOrderPolling();
    }
  }

  async function bootstrapApp() {
    const me = await apiJson("/api/auth/me", { silentAuth: true }).catch(() => ({
      authenticated: false,
      role: "guest",
      canViewIntegrations: false,
      publicDemoEnabled: true,
      hasAdminConfigured: false,
      authEnforced: false,
      user: null,
    }));
    state.auth = me;

    await loadPublicStore().catch(() => {});
    applyAuthVisibility();

    if (me.authenticated) {
      await loadAll();
      if (!isTabAllowedForRole(state.activeTab)) {
        switchTab("tab-overview");
      }
    } else {
      localStorage.removeItem(STORAGE_SECRET);
      setAuthToken("");
      if (state.activeTab !== "tab-checkout") {
        switchTab("tab-simulator");
      }
      if (me.publicDemoEnabled === false) {
        openUnlockModal("");
      }
    }
  }

  function readIntegrationsForm() {
    return {
      publicBaseUrl: $("integPublicBaseUrl").value.trim(),
      adminSecret: $("integAdminSecret").value.trim(),
      metaVerifyToken: $("integVerifyToken").value.trim(),
      metaAppSecret: $("integAppSecret").value.trim(),
      metaPageId: $("integPageId").value.trim(),
      metaPageAccessToken: $("integPageToken").value.trim(),
      metaIgAccountId: $("integIgAccountId").value.trim(),
      metaIgAccessToken: $("integIgToken").value.trim(),
      metaIgUseInstagramGraph: $("integIgUseGraph").checked,
      metaGraphApiVersion: $("integGraphVersion").value.trim() || "v21.0",
      aiProvider: $("integAiProvider").value,
      geminiApiKey: $("integGeminiKey").value.trim(),
      geminiModel: $("integGeminiModel").value.trim() || "gemini-3.5-flash-lite",
      geminiTtsModel: $("integGeminiTtsModel").value.trim() || "gemini-3.8-flash-tts",
      openaiApiKey: $("integOpenaiKey").value.trim(),
      openaiModel: $("integOpenaiModel").value.trim() || "gpt-4o-mini",
      azureSpeechKey: $("integAzureKey").value.trim(),
      azureSpeechRegion: $("integAzureRegion").value.trim() || "francecentral",
      elevenLabsApiKey: $("integElevenKey").value.trim(),
      elevenLabsModel: $("integElevenModel").value.trim() || "eleven_multilingual_v2",
      courierApi: {
        enabled: $("integCourierEnabled") ? $("integCourierEnabled").checked : false,
        autoNotifyCustomer: $("integCourierAutoNotify") ? $("integCourierAutoNotify").checked : true,
        provider: $("integCourierProvider") ? $("integCourierProvider").value : "dhd_ecotrack",
        courierName: $("integCourierName") ? $("integCourierName").value.trim() : "",
        baseUrl: $("integCourierBaseUrl") ? $("integCourierBaseUrl").value.trim() : "",
        trackingUrlTemplate: $("integCourierUrlTemplate") ? $("integCourierUrlTemplate").value.trim() : "",
        apiId: $("integCourierApiId") ? $("integCourierApiId").value.trim() : "",
        apiToken: $("integCourierApiToken") ? $("integCourierApiToken").value.trim() : "",
      },
    };
  }

  async function runIntegrationTest(target, resultEl) {
    resultEl.className = "test-result";
    resultEl.textContent = "Testing...";
    try {
      const res = await apiJson("/api/integrations/test", {
        method: "POST",
        body: JSON.stringify({
          target,
          integrations: readIntegrationsForm(),
        }),
      });
      const ms = res.latencyMs ? ` (${res.latencyMs}ms)` : "";
      if (res.ok) {
        if (target === "gemini" && res.model) {
          setSelectValueEnsuringOption($("integGeminiModel"), res.model);
        }
        const detail = res.pageName || res.username || res.message || "Connected";
        resultEl.className = "test-result is-ok";
        resultEl.textContent = `✓ ${detail}${ms}`;
        showToast(`${target.toUpperCase()} connected: ${detail}`, "success");
      } else {
        resultEl.className = "test-result is-err";
        resultEl.textContent = `✗ ${res.error || "Failed"}${ms}`;
        showToast(`${target.toUpperCase()} failed: ${res.error || "Check credentials"}`, "error");
      }
    } catch (err) {
      resultEl.className = "test-result is-err";
      resultEl.textContent = `✗ ${err.message}`;
      showToast(err.message, "error");
    }
  }

  async function toggleAgent() {
    if (!state.status) return;
    try {
      const res = await apiJson("/api/toggle", {
        method: "POST",
        body: JSON.stringify({ enabled: state.status.enabled === false }),
      });
      state.config = res.config;
      await refreshStatusOnly();
      showToast(
        res.enabled ? "Agent started" : "Agent paused",
        "success"
      );
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function sendSimulationMessage(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    const channel = $("simChannel").value;
    const senderGender = $("simGender").value;
    const voiceMode = $("simVoiceMode") ? $("simVoiceMode").value : "default";

    const userMsg = {
      role: "user",
      text: clean,
      channel,
      timestamp: Date.now(),
    };
    const pendingBotMsg = {
      role: "bot",
      pending: true,
      pendingKind: "text",
      channel,
      timestamp: Date.now(),
    };
    state.simMessages.push(userMsg, pendingBotMsg);
    renderSimThread();

    try {
      const payload = { text: clean, channel, voiceMode };
      if (senderGender === "male" || senderGender === "female") {
        payload.senderGender = senderGender;
      }
      const res = await apiJson("/api/simulate", {
        method: "POST",
        silentAuth: state.auth?.role === "guest" && state.auth?.publicDemoEnabled !== false,
        body: JSON.stringify(payload),
      });
      const finalBotMsg = {
        role: "bot",
        channel,
        timestamp: Date.now(),
        analysis: res.analysis,
        replySteps: res.replySteps || [],
      };
      const pIdx = state.simMessages.indexOf(pendingBotMsg);
      if (pIdx >= 0) {
        state.simMessages[pIdx] = finalBotMsg;
      } else {
        state.simMessages.push(finalBotMsg);
      }
      renderSimThread();
      refreshStatusOnly().catch(() => {});
    } catch (err) {
      const pIdx = state.simMessages.indexOf(pendingBotMsg);
      if (pIdx >= 0) {
        state.simMessages.splice(pIdx, 1);
        renderSimThread();
      }
      showToast(err.message, "error");
    }
  }

  async function sendSimulationVoiceFile(file) {
    if (!file) return;
    const channel = $("simChannel").value;
    const senderGender = $("simGender").value;
    const voiceMode = $("simVoiceMode") ? $("simVoiceMode").value : "default";

    let localAudioUrl = "";
    try {
      localAudioUrl = URL.createObjectURL(file);
    } catch {
      localAudioUrl = "";
    }
    const userMsg = {
      role: "user",
      text: `🎙️ [Customer Voice Note: ${file.name}]`,
      audioUrl: localAudioUrl,
      channel,
      timestamp: Date.now(),
    };
    const pendingBotMsg = {
      role: "bot",
      pending: true,
      pendingKind: "voice",
      channel,
      timestamp: Date.now(),
    };
    state.simMessages.push(userMsg, pendingBotMsg);
    renderSimThread();

    try {
      const form = new FormData();
      form.append("audio", file);
      form.append("channel", channel);
      form.append("voiceMode", voiceMode);
      if (senderGender === "male" || senderGender === "female") {
        form.append("senderGender", senderGender);
      }

      const resp = await apiFetch("/api/simulate/voice", {
        method: "POST",
        silentAuth: state.auth?.role === "guest" && state.auth?.publicDemoEnabled !== false,
        body: form,
      });
      const res = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(res.error || `HTTP ${resp.status}`);
      }

      if (res.voiceListener?.transcript) {
        userMsg.text = `🎙️ [Voice Heard]: "${res.voiceListener.transcript}"`;
      } else if (res.voiceListener?.understood === false) {
        userMsg.text = `🎙️ [Unclear Voice Note: ${file.name}]`;
      }

      const pIdx = state.simMessages.indexOf(pendingBotMsg);
      const finalBotMsg = {
        role: "bot",
        channel,
        timestamp: Date.now(),
        analysis: res.analysis,
        replySteps: res.replySteps || [],
        voiceListener: res.voiceListener || null,
      };
      if (pIdx >= 0) {
        state.simMessages[pIdx] = finalBotMsg;
      } else {
        state.simMessages.push(finalBotMsg);
      }
      renderSimThread();
      refreshStatusOnly().catch(() => {});
    } catch (err) {
      const pIdx = state.simMessages.indexOf(pendingBotMsg);
      if (pIdx >= 0) {
        state.simMessages.splice(pIdx, 1);
        renderSimThread();
      }
      showToast(err.message, "error");
    }
  }

  async function downloadWithAuth(url, fallbackFilename) {
    try {
      const res = await apiFetch(url);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = fallbackFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      showToast(`Downloaded ${fallbackFilename}`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function bindEvents() {
    // Navigation & Mobile Drawer
    document.querySelectorAll(".nav-item[data-tab], .brand-lockup[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        switchTab(el.dataset.tab || el.dataset.nav);
      });
    });

    $("menuToggleBtn").addEventListener("click", () => {
      $("sidebar").classList.add("open");
      $("sidebarBackdrop").classList.add("open");
    });
    $("sidebarCloseBtn").addEventListener("click", closeMobileSidebar);
    $("sidebarBackdrop").addEventListener("click", closeMobileSidebar);

    // Language & Theme
    document.querySelectorAll("#langSwitcher button").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(btn.dataset.lang));
    });
    $("themeToggleBtn").addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    // Sign In, Setup Owner Admin & Sign Out
    $("sidebarSignInBtn")?.addEventListener("click", () => openUnlockModal("", { setupMode: false }));
    $("topbarAuthBtn")?.addEventListener("click", () => openUnlockModal("", { setupMode: false }));
    $("demoGoSignInBtn")?.addEventListener("click", () => openUnlockModal("", { setupMode: false }));
    $("mobileBarSignInBtn")?.addEventListener("click", () => openUnlockModal("", { setupMode: false }));
    $("closeUnlockModalBtn")?.addEventListener("click", closeUnlockModal);
    $("switchToAdminSetupBtn")?.addEventListener("click", () => openUnlockModal("", { setupMode: true }));

    $("mobileBarMenuBtn")?.addEventListener("click", () => {
      $("sidebar").classList.add("open");
      $("sidebarBackdrop").classList.add("open");
    });
    document.querySelectorAll("#mobileBottomBar [data-mobile-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.mobileTab));
    });

    $("topbarOrderBtn")?.addEventListener("click", () => switchTab("tab-checkout"));
    $("demoGoCheckoutBtn")?.addEventListener("click", () => switchTab("tab-checkout"));
    $("checkoutBackToSimBtn")?.addEventListener("click", () => switchTab("tab-simulator"));

    $("unlockForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = ($("loginUsernameInput")?.value || "").trim();
      const secretOrPw = $("unlockSecretInput").value.trim();
      if (!secretOrPw) return;

      try {
        if (state.authSetupMode) {
          const res = await apiJson("/api/auth/setup-admin", {
            method: "POST",
            silentAuth: true,
            body: JSON.stringify({ username: username || "admin", password: secretOrPw }),
          });
          localStorage.removeItem(STORAGE_SECRET);
          setAuthToken(res.token);
          closeUnlockModal();
          state.activeTab = "tab-overview";
          await bootstrapApp();
          switchTab("tab-overview");
          showToast("Owner Admin account created & APIs secured!", "success");
        } else {
          const res = await apiJson("/api/auth/login", {
            method: "POST",
            silentAuth: true,
            body: JSON.stringify({ username, password: secretOrPw }),
          });
          localStorage.removeItem(STORAGE_SECRET);
          setAuthToken(res.token);
          closeUnlockModal();
          state.activeTab = "tab-overview";
          await bootstrapApp();
          switchTab("tab-overview");
          const who = res.user?.displayName || res.user?.username || (res.role === "admin" ? "Owner Admin" : "Client");
          showToast(`Welcome, ${who}!`, "success");
        }
      } catch (err) {
        const msg = err?.message && !String(err.message).includes("401")
          ? err.message
          : "Invalid username or password. Please try again.";
        openUnlockModal(msg, { setupMode: state.authSetupMode });
      }
    });

    $("lockSecretBtn").addEventListener("click", async () => {
      stopOrderPolling();
      state.knownOrderIds = null;
      state.unreadOrdersCount = 0;
      renderUnreadOrdersBadge();
      localStorage.removeItem(STORAGE_SECRET);
      setAuthToken("");
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      state.config = null;
      state.status = null;
      state.orders = [];
      state.logs = [];
      state.users = [];
      state.activeTab = "tab-simulator";
      await bootstrapApp();
      switchTab("tab-simulator");
      showToast("Signed out — back to Public Simulator", "info");
    });

    // Confirm modal
    $("confirmCloseBtn").addEventListener("click", closeConfirm);
    $("confirmCancelBtn").addEventListener("click", closeConfirm);
    $("confirmOkBtn").addEventListener("click", async () => {
      const cb = state.confirmCallback;
      closeConfirm();
      if (cb) await cb();
    });

    // Agent Toggle & Overview
    $("agentToggleBtn").addEventListener("click", toggleAgent);
    $("heroToggleBtn").addEventListener("click", toggleAgent);
    $("quickSimBtn").addEventListener("click", () => switchTab("tab-simulator"));

    $("exportConfigBtn").addEventListener("click", () => {
      const includeSecrets = $("exportIncludeSecrets").checked ? "true" : "false";
      downloadWithAuth(`/api/config/export?includeSecrets=${includeSecrets}`, "ay-ma-config.json");
    });

    $("importConfigBtn").addEventListener("click", () => $("importConfigFile").click());
    $("importConfigFile").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        await apiJson("/api/config/import", {
          method: "POST",
          body: JSON.stringify(parsed),
        });
        await loadAll();
        showToast("Configuration imported successfully", "success");
      } catch (err) {
        showToast(`Import failed: ${err.message}`, "error");
      }
    });

    $("resetConfigBtn").addEventListener("click", () => {
      openConfirm({
        title: t("overview.resetDefaults"),
        message: "Reset all settings, products, and delivery overrides to clean defaults?",
        onConfirm: async () => {
          try {
            await apiJson("/api/config/reset", { method: "POST" });
            await loadAll();
            showToast("Configuration reset to defaults", "success");
          } catch (err) {
            showToast(err.message, "error");
          }
        },
      });
    });

    // Simulator
    initSimPanelsResponsive();
    updateSimOptionsSummary();

    $("simOptionsToggleBtn")?.addEventListener("click", () => {
      const panel = $("simOptionsPanel");
      const btn = $("simOptionsToggleBtn");
      if (!panel || !btn) return;
      const nextOpen = !panel.classList.contains("is-open");
      panel.classList.toggle("is-open", nextOpen);
      btn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
    });

    $("simInspectorToggleBtn")?.addEventListener("click", () => {
      const insp = $("simInspector");
      const btn = $("simInspectorToggleBtn");
      if (!insp || !btn) return;
      const nextOpen = !insp.classList.contains("is-open");
      insp.classList.toggle("is-open", nextOpen);
      btn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
    });

    ["simChannel", "simGender", "simVoiceMode"].forEach((id) => {
      $(id)?.addEventListener("change", updateSimOptionsSummary);
    });

    const simInputEl = $("simInput");
    if (simInputEl) {
      simInputEl.addEventListener("input", () => {
        simInputEl.style.height = "auto";
        simInputEl.style.height = `${Math.min(simInputEl.scrollHeight, 110)}px`;
      });
      simInputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          $("simForm").requestSubmit();
        }
      });
    }

    $("simForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = $("simInput");
      const val = input.value;
      input.value = "";
      input.style.height = "auto";
      await sendSimulationMessage(val);
    });

    if ($("simVoiceUploadBtn") && $("simVoiceFileInput")) {
      $("simVoiceUploadBtn").addEventListener("click", () => $("simVoiceFileInput").click());
      $("simVoiceFileInput").addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (file) {
          await sendSimulationVoiceFile(file);
        }
        e.target.value = "";
      });
    }

    // Live Microphone Voice Recorder in Chat Simulator
    if ($("simMicRecordBtn") && $("simMicRecordingBar")) {
      let micRecorder = null;
      let micStream = null;
      let micChunks = [];
      let micTimerId = null;
      let micSeconds = 0;
      let micDiscardOnStop = false;

      const formatTimer = (sec) => {
        const m = String(Math.floor(sec / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        return `${m}:${s}`;
      };

      const setMicButtonState = (recording) => {
        const btn = $("simMicRecordBtn");
        if (!btn) return;
        btn.classList.toggle("is-recording", recording);
        btn.setAttribute("aria-pressed", recording ? "true" : "false");
        const iconSpan = btn.querySelector("span[aria-hidden='true']");
        const textSpan = btn.querySelector(".composer-btn-text");
        if (iconSpan && textSpan) {
          iconSpan.textContent = recording ? "⏹" : "🎙️";
          textSpan.textContent = recording ? t("sim.stopMicBtn") : t("sim.micBtn");
        } else {
          btn.textContent = recording ? `⏹ ${t("sim.stopMicBtn")}` : `🎙️ ${t("sim.micBtn")}`;
        }
      };

      const cleanupMicUi = () => {
        if (micTimerId) {
          clearInterval(micTimerId);
          micTimerId = null;
        }
        if (micStream) {
          micStream.getTracks().forEach((tr) => tr.stop());
          micStream = null;
        }
        $("simMicRecordingBar").classList.add("hidden");
        setMicButtonState(false);
        if ($("simMicTimer")) $("simMicTimer").textContent = "00:00";
      };

      const startMic = async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
          showToast("Microphone recording requires HTTPS or localhost in a modern browser.", "error");
          return;
        }
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const candidates = [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/ogg;codecs=opus",
            "audio/mp4",
          ];
          const chosenMime =
            typeof MediaRecorder.isTypeSupported === "function"
              ? candidates.find((m) => MediaRecorder.isTypeSupported(m)) || ""
              : "";
          micChunks = [];
          micDiscardOnStop = false;
          micRecorder = chosenMime
            ? new MediaRecorder(micStream, { mimeType: chosenMime })
            : new MediaRecorder(micStream);

          micRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) micChunks.push(ev.data);
          };

          micRecorder.onstop = async () => {
            const actualMime = micRecorder?.mimeType || chosenMime || "audio/webm";
            const chunksCopy = [...micChunks];
            cleanupMicUi();
            micRecorder = null;
            if (micDiscardOnStop || chunksCopy.length === 0) return;
            const blob = new Blob(chunksCopy, { type: actualMime });
            const ext = actualMime.includes("mp4")
              ? "m4a"
              : actualMime.includes("ogg")
              ? "ogg"
              : "webm";
            const file = new File([blob], `mic-voice-${Date.now()}.${ext}`, {
              type: actualMime.split(";")[0],
            });
            await sendSimulationVoiceFile(file);
          };

          micSeconds = 0;
          if ($("simMicTimer")) $("simMicTimer").textContent = "00:00";
          $("simMicRecordingBar").classList.remove("hidden");
          setMicButtonState(true);
          micTimerId = setInterval(() => {
            micSeconds += 1;
            if ($("simMicTimer")) $("simMicTimer").textContent = formatTimer(micSeconds);
          }, 1000);
          micRecorder.start(200);
        } catch (err) {
          cleanupMicUi();
          const errName = String(err?.name || "");
          const errMsg = String(err?.message || "Permission denied");
          if (
            errName === "NotAllowedError" ||
            errName === "PermissionDeniedError" ||
            errName === "SecurityError" ||
            /permission|denied|overlay|bubble/i.test(errMsg)
          ) {
            showToast(
              "Mic blocked by Android overlay or browser permission. Close floating bubbles/overlays, allow Mic in Site Settings, or tap 📎 Audio.",
              "error",
              7000
            );
          } else {
            showToast(`Microphone error: ${errMsg}`, "error");
          }
        }
      };

      const stopAndSendMic = () => {
        if (micRecorder && micRecorder.state !== "inactive") {
          micDiscardOnStop = false;
          micRecorder.stop();
        } else {
          cleanupMicUi();
        }
      };

      const cancelMic = () => {
        micDiscardOnStop = true;
        if (micRecorder && micRecorder.state !== "inactive") {
          micRecorder.stop();
        } else {
          cleanupMicUi();
        }
        showToast("Voice recording cancelled", "info");
      };

      $("simMicRecordBtn").addEventListener("click", () => {
        if (micRecorder && micRecorder.state === "recording") {
          stopAndSendMic();
        } else {
          startMic();
        }
      });
      $("simMicStopSendBtn")?.addEventListener("click", stopAndSendMic);
      $("simMicCancelBtn")?.addEventListener("click", cancelMic);
    }

    $("simQuickChips").querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => sendSimulationMessage(btn.dataset.msg));
    });

    $("simResetBtn").addEventListener("click", async () => {
      try {
        await apiJson("/api/simulate/reset", {
          method: "POST",
          silentAuth: state.auth?.role === "guest" && state.auth?.publicDemoEnabled !== false,
          body: JSON.stringify({ channel: $("simChannel").value }),
        });
        state.simMessages = [];
        renderSimThread();
        renderSimInspector();
        showToast("Simulator conversation reset", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Products & Pricing
    $("savePricingBtn").addEventListener("click", async () => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            pricing: {
              currencyLabel: $("pricingCurrencyLabel").value.trim() || "DA",
              currencyArabic: $("pricingCurrencyArabic").value.trim() || "دج",
              enableAlfDisplay: $("pricingEnableAlfDisplay").checked,
            },
          }),
        });
        renderProducts();
        showToast("Currency & pricing saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("addProductBtn").addEventListener("click", () => openProductModal(null));
    $("closeProductModal").addEventListener("click", closeProductModal);
    $("cancelProductModal").addEventListener("click", closeProductModal);

    $("productForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const editId = $("prodEditId").value;
      const payload = {
        name: $("prodName").value.trim(),
        price: Number($("prodPrice").value || 0),
        variants: $("prodVariants").value.trim(),
        keywords: $("prodKeywords").value,
        description: $("prodDescription").value.trim(),
        priceReplyText: $("prodPriceReplyText").value,
        voiceFile: $("prodVoiceFile").value,
        voiceUrl: $("prodVoiceUrl").value.trim(),
        imageUrl: $("prodImageUrl") ? $("prodImageUrl").value.trim() : "",
        active: $("prodActive").checked,
        isDefault: $("prodIsDefault").checked,
      };
      try {
        const res = editId
          ? await apiJson(`/api/products/${encodeURIComponent(editId)}`, {
              method: "PUT",
              body: JSON.stringify(payload),
            })
          : await apiJson("/api/products", {
              method: "POST",
              body: JSON.stringify(payload),
            });
        state.config.products = res.products;
        closeProductModal();
        renderProducts();
        renderChecklist();
        refreshStatusOnly().catch(() => {});
        showToast("Product saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Voice & Messaging
    const dropzone = $("voiceDropzone");
    $("voiceBrowseBtn").addEventListener("click", () => $("voiceFileInput").click());
    $("voiceFileInput").addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (f) uploadVoiceFile(f);
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      const f = e.dataTransfer?.files?.[0];
      if (f) uploadVoiceFile(f);
    });

    $("saveMessagingBtn").addEventListener("click", async () => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            channels: {
              facebook: $("chanFacebook").checked,
              instagram: $("chanInstagram").checked,
            },
            messaging: {
              voiceUrl: $("msgVoiceUrl").value.trim(),
              sendOrder: $("msgSendOrder").value,
              priceReplyText: $("msgPriceReplyText").value,
              replyCooldownMinutes: Number($("msgCooldownMinutes").value || 0),
              humanTakeoverMinutes: Number($("msgTakeoverMinutes").value || 0),
              replyToComments: $("msgReplyToComments").checked,
              commentReplyText: $("msgCommentReplyText").value.trim(),
              commentPollingEnabled: $("msgCommentPollingEnabled").checked,
              commentPollIntervalSeconds: Number($("msgCommentPollIntervalSeconds").value || 45),
              smartFaqReplies: $("msgSmartFaqReplies").checked,
              orderAutoSilence: $("msgOrderAutoSilence").checked,
              storeKnowledge: $("msgStoreKnowledge").value,
              aiSystemPrompt: $("msgAiSystemPrompt").value,
              replyToGeneralMessages: $("msgReplyToGeneral").checked,
              generalReplyText: $("msgGeneralReplyText").value,
              customPriceKeywords: $("msgCustomPriceKeywords").value,
              customOrderKeywords: $("msgCustomOrderKeywords").value,
              ignoreKeywords: $("msgIgnoreKeywords").value,
              analyzeBeforeReply: $("msgAnalyzeBeforeReply")
                ? $("msgAnalyzeBeforeReply").checked
                : true,
              intentModes: {
                deliveryTariff: $("intentModeDelivery")?.value || "text_only",
                askWilaya: $("intentModeAskWilaya")?.value || "text_only",
                smartFaq: $("intentModeSmartFaq")?.value || "text_only",
                generalReply: $("intentModeGeneral")?.value || "text_only",
              },
              voiceListener: {
                enabled: $("vlEnabled") ? $("vlEnabled").checked : true,
                unclearResponseMode: $("vlUnclearResponseMode")?.value || "text_only",
                unclearReplyText: $("vlUnclearReplyText")?.value.trim() || "",
              },
              fullAiManager: {
                enabled: $("fullAiEnabled") ? $("fullAiEnabled").checked : false,
                responseMode: state.fullAiMode || "both",
              },
              voiceGenerator: {
                enabled: $("vgEnabled").checked,
                provider: $("vgProvider").value,
                gender: state.vgGender,
                voiceId: $("vgVoiceId").value,
                customVoiceId: $("vgCustomVoiceId").value.trim(),
                darijaTone: $("vgDarijaTone").value,
                speakingRate: $("vgSpeakingRate").value,
                optimizeDarijaPronunciation: $("vgOptimizeDarija").checked,
                useAiDarijaRewrite: $("vgUseAiRewrite").checked,
                scriptTemplate: $("vgScriptTemplate").value,
                fallbackToStaticVoice: $("vgFallbackStatic").checked,
              },
            },
          }),
        });
        await refreshStatusOnly();
        populateConfigForms();
        renderCustomRules();
        renderChecklist();
        showToast("Voice & messaging settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Full AI Conversation Manager (All Conversations + Voice/Message/Both Selector)
    const saveFullAiManager = async (msg) => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            messaging: {
              fullAiManager: {
                enabled: $("fullAiEnabled") ? $("fullAiEnabled").checked : false,
                responseMode: state.fullAiMode || "both",
              },
            },
          }),
        });
        await refreshStatusOnly().catch(() => {});
        showToast(msg, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    $("fullAiEnabled")?.addEventListener("change", () => {
      const enabled = $("fullAiEnabled").checked;
      saveFullAiManager(
        enabled
          ? "Full AI Conversation Manager activated"
          : "Full AI Conversation Manager turned off"
      );
    });

    document.querySelectorAll("#fullAiModePills button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.fullMode;
        if (!["text_only", "voice_only", "both"].includes(mode)) return;
        state.fullAiMode = mode;
        updateFullAiModeButtons();
        const label =
          mode === "voice_only"
            ? "Voice Only"
            : mode === "text_only"
            ? "Message Only"
            : "Both (Message + Voice)";
        saveFullAiManager(`AI Reply Mode set to: ${label}`);
      });
    });

    // Custom Reply Rules & Conversation Analysis Controls
    $("addRuleBtn")?.addEventListener("click", () => openRuleModal());
    $("closeRuleModal")?.addEventListener("click", closeRuleModal);
    $("cancelRuleModal")?.addEventListener("click", closeRuleModal);
    $("ruleResponseMode")?.addEventListener("change", syncRuleModalVisibility);
    $("ruleVoiceSource")?.addEventListener("change", syncRuleModalVisibility);

    $("msgAnalyzeBeforeReply")?.addEventListener("change", async () => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            messaging: {
              analyzeBeforeReply: $("msgAnalyzeBeforeReply").checked,
            },
          }),
        });
        showToast(
          $("msgAnalyzeBeforeReply").checked
            ? "Conversation analysis before reply enabled"
            : "Conversation analysis before reply disabled",
          "success"
        );
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("ruleForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const editId = $("ruleEditId").value.trim();
      const responseMode = $("ruleResponseMode").value || "both";
      const replyText = $("ruleReplyText").value;
      const voiceSource = $("ruleVoiceSource").value || "ai_voice";
      const voiceScript = $("ruleVoiceScript").value;

      if (responseMode !== "voice_only" && !replyText.trim()) {
        showToast("Enter the text message to send (or switch Reply Format to Voice Only)", "error");
        return;
      }
      if (responseMode === "voice_only" && voiceSource === "ai_voice" && !voiceScript.trim() && !replyText.trim()) {
        showToast("Enter a Custom AI Voice Script or Message Text so AI knows what to speak", "error");
        return;
      }

      const rulePayload = {
        id: editId || `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: $("ruleName").value.trim() || "Custom Rule",
        enabled: $("ruleEnabled").checked,
        condition: $("ruleCondition").value.trim(),
        keywords: $("ruleKeywords")
          .value.split(/[,،\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        responseMode,
        sendOrder: $("ruleSendOrder").value || "text_then_voice",
        replyText,
        voiceSource,
        voiceGender: $("ruleVoiceGender").value || "auto",
        voiceFile: $("ruleVoiceFile").value || "",
        voiceUrl: $("ruleVoiceUrl").value.trim(),
        voiceScript,
        aiAnalyzeContext: $("ruleAiAnalyzeContext").checked,
      };

      const existing = Array.isArray(state.config?.messaging?.customRules)
        ? [...state.config.messaging.customRules]
        : [];
      const idx = editId ? existing.findIndex((r) => r.id === editId) : -1;
      if (idx >= 0) {
        existing[idx] = rulePayload;
      } else {
        existing.push(rulePayload);
      }

      closeRuleModal();
      await saveCustomRulesList(existing, editId ? "Reply rule updated" : "Reply rule added");
    });

    // Voice Generator interactive controls & preview
    $("vgEnabled").addEventListener("change", updateVgProviderBadge);
    $("vgProvider").addEventListener("change", () => renderVoiceGeneratorOptions());
    document.querySelectorAll("#vgGenderPills button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.vgGender = btn.dataset.gender === "male" ? "male" : "female";
        updateVgGenderButtons();
        renderVoiceGeneratorOptions();
      });
    });

    $("vgPreviewBtn").addEventListener("click", async () => {
      const btn = $("vgPreviewBtn");
      const outBox = $("vgPreviewOutput");
      const scriptEl = $("vgPreviewScript");
      const audioEl = $("vgPreviewAudio");
      btn.disabled = true;
      try {
        // Save voiceGenerator settings first so scriptTemplate & optimization flags apply immediately
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            messaging: {
              voiceGenerator: {
                enabled: $("vgEnabled").checked,
                provider: $("vgProvider").value,
                gender: state.vgGender,
                voiceId: $("vgVoiceId").value,
                customVoiceId: $("vgCustomVoiceId").value.trim(),
                darijaTone: $("vgDarijaTone").value,
                speakingRate: $("vgSpeakingRate").value,
                optimizeDarijaPronunciation: $("vgOptimizeDarija").checked,
                useAiDarijaRewrite: $("vgUseAiRewrite").checked,
                scriptTemplate: $("vgScriptTemplate").value,
                fallbackToStaticVoice: $("vgFallbackStatic").checked,
              },
            },
          }),
        });

        const res = await apiJson("/api/voice/generate", {
          method: "POST",
          body: JSON.stringify({
            samplePrice: Number($("vgPreviewPrice").value || 3200),
            provider: $("vgProvider").value,
            voiceId: $("vgVoiceId").value,
            customVoiceId: $("vgCustomVoiceId").value.trim(),
            gender: state.vgGender,
            darijaTone: $("vgDarijaTone").value,
            speakingRate: $("vgSpeakingRate").value,
            useAiDarijaRewrite: $("vgUseAiRewrite").checked,
          }),
        });
        scriptEl.textContent = `${res.script}  [${res.provider} · ${res.voiceId}]`;
        audioEl.src = res.previewUrl;
        outBox.classList.remove("hidden");
        audioEl.play().catch(() => {});
        showToast("Generated Darija voice note!", "success");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
      }
    });

    const showDiag = (data) => {
      const box = $("commentsDiagBox");
      box.textContent = JSON.stringify(data, null, 2);
      box.classList.remove("hidden");
    };

    $("btnSubComments").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/comments/subscribe", { method: "POST" });
        showDiag(res);
        showToast(
          res.feedSubscribed ? "FB Comment Webhook activated" : res.error || "Check diagnostics",
          res.feedSubscribed ? "success" : "error"
        );
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btnScanComments").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/comments/scan", {
          method: "POST",
          body: JSON.stringify({ maxAgeMinutes: 60 }),
        });
        showDiag(res);
        showToast(`Scanned ${res.scanned ?? 0} comment(s)`, res.ok ? "success" : "error");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btnDiagComments").addEventListener("click", async () => {
      try {
        const res = await apiJson("/api/comments/diagnostics");
        showDiag(res);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Delivery & Tariffs
    $("saveDeliveryBtn").addEventListener("click", async () => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            delivery: {
              enabled: $("delivEnabled").checked,
              courierName: $("delivCourierName").value.trim(),
              deskUnavailableLabel: $("delivDeskUnavailableLabel").value.trim(),
              unavailableMessage: $("delivUnavailableMessage").value.trim(),
              replyTemplate: $("delivReplyTemplate").value,
              askPrompts: {
                male: $("delivAskMale").value.trim(),
                female: $("delivAskFemale").value.trim(),
                neutral: $("delivAskNeutral").value.trim(),
              },
            },
          }),
        });
        await loadTariffs();
        showToast("Delivery settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btnBulkDelta").addEventListener("click", async () => {
      const deltaHome = Number($("bulkDeltaHome").value || 0);
      const deltaDesk = Number($("bulkDeltaDesk").value || 0);
      if (!deltaHome && !deltaDesk) {
        return showToast("Enter a delta value first", "error");
      }
      try {
        await apiJson("/api/tariffs/bulk", {
          method: "POST",
          body: JSON.stringify({ deltaHome, deltaDesk }),
        });
        await loadTariffs();
        showToast("Bulk delta applied to all zones", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btnBulkFlat").addEventListener("click", async () => {
      const fh = $("bulkFlatHome").value.trim();
      const fd = $("bulkFlatDesk").value.trim();
      if (fh === "" && fd === "") {
        return showToast("Enter a flat Home or Desk price first", "error");
      }
      try {
        await apiJson("/api/tariffs/bulk", {
          method: "POST",
          body: JSON.stringify({
            flatHome: fh === "" ? null : Number(fh),
            flatDesk: fd === "" ? null : Number(fd),
          }),
        });
        await loadTariffs();
        showToast("Flat rate applied to all zones", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("btnBulkResetAll").addEventListener("click", () => {
      openConfirm({
        title: t("delivery.resetAll"),
        message: "Reset all delivery zone overrides back to default tariffs?",
        onConfirm: async () => {
          try {
            await apiJson("/api/tariffs/bulk", {
              method: "POST",
              body: JSON.stringify({ action: "reset_all" }),
            });
            await loadTariffs();
            showToast("All tariffs reset to defaults", "success");
          } catch (err) {
            showToast(err.message, "error");
          }
        },
      });
    });

    $("addZoneForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const codeRaw = $("zoneCode").value.trim();
      const deskRaw = $("zoneDeskPrice").value.trim();
      try {
        await apiJson("/api/tariffs/zones", {
          method: "POST",
          body: JSON.stringify({
            code: codeRaw ? Number(codeRaw) : undefined,
            nameAr: $("zoneNameAr").value.trim(),
            nameFr: $("zoneNameFr").value.trim(),
            homePrice: Number($("zoneHomePrice").value || 0),
            deskPrice: deskRaw === "" ? null : Number(deskRaw),
            aliases: $("zoneAliases").value,
          }),
        });
        $("addZoneForm").reset();
        $("zoneHomePrice").value = "500";
        await loadTariffs();
        showToast("Custom zone added", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("tariffsSearch").addEventListener("input", renderTariffsTable);
    $("tariffsFilter").addEventListener("change", renderTariffsTable);
    $("refreshTariffsBtn").addEventListener("click", () => {
      loadTariffs().then(() => showToast("Tariffs refreshed", "success")).catch((e) => showToast(e.message, "error"));
    });

    // Integrations
    $("useCurrentHostBtn").addEventListener("click", () => {
      const origin = window.location.origin;
      const webhookPath = state.status?.scope?.webhookPath || "/webhook";
      $("integPublicBaseUrl").value = origin;
      $("webhookCallbackUrl").value = `${origin}${webhookPath}`;
      showToast("Set to current host (click Save API Settings to persist)");
    });

    const copyText = async (val, label) => {
      try {
        await navigator.clipboard.writeText(val);
        showToast(`${label} copied`, "success");
      } catch {
        showToast("Copy failed — select and copy manually", "error");
      }
    };
    $("copyWebhookBtn").addEventListener("click", () => copyText($("webhookCallbackUrl").value, "Callback URL"));
    $("copyVerifyTokenBtn").addEventListener("click", () => copyText($("integVerifyToken").value, "Verify Token"));

    $("testFbBtn").addEventListener("click", () => runIntegrationTest("facebook", $("testFbResult")));
    $("testIgBtn").addEventListener("click", () => runIntegrationTest("instagram", $("testIgResult")));
    $("testGeminiBtn").addEventListener("click", () => runIntegrationTest("gemini", $("testGeminiResult")));
    $("testOpenaiBtn").addEventListener("click", () => runIntegrationTest("openai", $("testOpenaiResult")));
    $("testAzureBtn").addEventListener("click", () => runIntegrationTest("azure", $("testAzureResult")));
    $("testElevenBtn").addEventListener("click", () => runIntegrationTest("elevenlabs", $("testElevenResult")));
    $("testCourierBtn")?.addEventListener("click", () => runIntegrationTest("courier", $("testCourierResult")));

    $("integCourierProvider")?.addEventListener("change", (e) => {
      const preset = COURIER_PRESET_DEFAULTS[e.target.value];
      if (!preset) return;
      if ($("integCourierName") && !$("integCourierName").value.trim()) {
        $("integCourierName").value = preset.courierName;
      }
      if ($("integCourierBaseUrl") && preset.baseUrl) {
        $("integCourierBaseUrl").value = preset.baseUrl;
      }
      if ($("integCourierUrlTemplate") && preset.trackingUrlTemplate) {
        $("integCourierUrlTemplate").value = preset.trackingUrlTemplate;
      }
    });

    if ($("loadGeminiModelsBtn")) {
      $("loadGeminiModelsBtn").addEventListener("click", () => fetchGeminiModelsForKey({ silent: false }));
    }
    if ($("integGeminiKey")) {
      let geminiKeyDebounce = null;
      let lastFetchedKey = "";
      const triggerGeminiModelFetch = () => {
        const val = $("integGeminiKey").value.trim();
        if (val.length >= 20 && val !== lastFetchedKey) {
          lastFetchedKey = val;
          fetchGeminiModelsForKey({ silent: true });
        }
      };
      $("integGeminiKey").addEventListener("change", triggerGeminiModelFetch);
      $("integGeminiKey").addEventListener("input", () => {
        clearTimeout(geminiKeyDebounce);
        const val = $("integGeminiKey").value.trim();
        if (val.length >= 25 && val !== lastFetchedKey) {
          geminiKeyDebounce = setTimeout(triggerGeminiModelFetch, 450);
        }
      });
    }

    $("saveIntegrationsBtn").addEventListener("click", async () => {
      const integ = readIntegrationsForm();
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({ integrations: integ }),
        });
        // Keep local dashboard secret synchronized so user doesn't lock themselves out on save
        if (integ.adminSecret) {
          localStorage.setItem(STORAGE_SECRET, integ.adminSecret);
        } else {
          localStorage.removeItem(STORAGE_SECRET);
        }
        state.voiceCatalog = await apiJson("/api/voice/catalog").catch(() => state.voiceCatalog);
        await refreshStatusOnly();
        populateConfigForms();
        renderChecklist();
        showToast("API & integration settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Orders & Logs + Live Tracking
    $("ordersSearch").addEventListener("input", renderOrdersTable);
    $("ordersStatusFilter").addEventListener("change", renderOrdersTable);
    $("refreshOrdersBtn").addEventListener("click", () => {
      loadOrdersAndLogs().then(() => showToast("Orders refreshed", "success")).catch((e) => showToast(e.message, "error"));
    });
    $("exportOrdersCsvBtn").addEventListener("click", () => {
      downloadWithAuth("/api/orders/export.csv", "ay-ma-orders.csv");
    });

    $("openAddOrderModalBtn")?.addEventListener("click", () => openOrderModal(null));
    $("closeOrderModal")?.addEventListener("click", closeOrderModal);
    $("cancelOrderModal")?.addEventListener("click", closeOrderModal);
    $("closeTrackingModal")?.addEventListener("click", closeTrackingCardModal);
    $("doneTrackingModalBtn")?.addEventListener("click", closeTrackingCardModal);

    $("orderForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const editId = $("orderEditId").value.trim();
      const payload = {
        trackingNumber: $("orderTrackingInput").value.trim(),
        status: $("orderStatusSelect").value || "confirmed",
        name: $("orderCustomerName").value.trim(),
        phone: $("orderCustomerPhone").value.trim(),
        wilaya: $("orderWilayaInput").value.trim(),
        productName: $("orderProductName").value.trim(),
        variant: $("orderVariantInput").value.trim(),
        qty: Number($("orderQtyInput").value || 1),
        price: $("orderPriceInput").value === "" ? undefined : Number($("orderPriceInput").value),
        imageUrl: $("orderImageUrlInput").value.trim(),
        etaText: $("orderEtaInput").value.trim(),
      };
      try {
        let trackRes = null;
        if (editId) {
          await apiJson(`/api/orders/${encodeURIComponent(editId)}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          });
          trackRes = await apiJson(`/api/orders/${encodeURIComponent(editId)}/track`, {
            method: "POST",
            body: JSON.stringify({ trackingNumber: payload.trackingNumber }),
          });
        } else {
          trackRes = await apiJson("/api/orders", {
            method: "POST",
            body: JSON.stringify(payload),
          });
        }
        closeOrderModal();
        await loadOrdersAndLogs();
        await refreshStatusOnly();
        if (trackRes?.tracking) {
          openTrackingCardModal({
            tracking: trackRes.tracking,
            message: trackRes.message,
            order: trackRes.order,
          });
        }
        showToast(editId ? "Order updated & tracked" : "Order added & tracked", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    const handleQuickTrack = async () => {
      const code = ($("quickTrackInput")?.value || "").trim();
      if (!code) {
        showToast("Enter a tracking number (e.g. #UC56831)", "error");
        return;
      }
      try {
        const res = await apiJson(`/api/tracking/${encodeURIComponent(code)}`);
        openTrackingCardModal({
          tracking: res.tracking,
          message: res.message,
          order: res.order,
        });
      } catch (err) {
        showToast(err.message, "error");
      }
    };
    $("quickTrackBtn")?.addEventListener("click", handleQuickTrack);
    $("quickTrackInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleQuickTrack();
      }
    });

    $("copyTrackingMsgBtn")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(activeTrackingModalState.message || "");
        showToast("Tracking message copied", "success");
      } catch {
        showToast("Copy failed", "error");
      }
    });

    $("notifyTrackingCustomerBtn")?.addEventListener("click", async () => {
      const ord = activeTrackingModalState.order;
      if (!ord?.id) return;
      try {
        const res = await apiJson(`/api/orders/${encodeURIComponent(ord.id)}/track`, {
          method: "POST",
          body: JSON.stringify({ notifyCustomer: true }),
        });
        showToast(
          res.notified
            ? `Sent live update to customer on ${ord.channel}`
            : `Could not send customer message: ${res.notifyResult?.error || "check Meta token"}`,
          res.notified ? "success" : "error"
        );
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("refreshLogsBtn").addEventListener("click", () => {
      loadOrdersAndLogs().then(() => showToast("Logs refreshed", "success")).catch((e) => showToast(e.message, "error"));
    });
    $("clearLogsBtn").addEventListener("click", () => {
      openConfirm({
        title: t("logs.clear"),
        message: "Clear all recorded activity logs?",
        onConfirm: async () => {
          try {
            await apiJson("/api/logs", { method: "DELETE" });
            await loadOrdersAndLogs();
            await refreshStatusOnly();
            showToast("Logs cleared", "success");
          } catch (err) {
            showToast(err.message, "error");
          }
        },
      });
    });

    // Brand
    $("brandPrimaryColor").addEventListener("input", (e) => {
      $("brandPrimaryColorHex").value = e.target.value;
      applyBrandColor(e.target.value);
    });
    $("brandPrimaryColorHex").addEventListener("input", (e) => {
      const val = e.target.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        $("brandPrimaryColor").value = val;
        applyBrandColor(val);
      }
    });

    $("saveBrandBtn").addEventListener("click", async () => {
      const nextLang = $("brandUiLanguage").value;
      const color = $("brandPrimaryColorHex").value.trim();
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            brand: {
              agentName: $("brandAgentName").value.trim() || "AY-MA",
              storeName: $("brandStoreName").value.trim() || "My Store",
              storeTagline: $("brandStoreTagline").value.trim(),
              contactEmail: $("brandContactEmail").value.trim(),
              primaryColor: /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : "#0284c7",
              uiLanguage: nextLang,
              privacyPolicyText: $("brandPrivacyText").value,
              dataDeletionText: $("brandDataDeletionText").value,
            },
          }),
        });
        await refreshStatusOnly();
        populateConfigForms();
        applyLanguage(nextLang);
        showToast("Brand & white-label settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Public Storefront Order / Checkout (COD & BaridiMob)
    $("checkoutProductId")?.addEventListener("change", updateCheckoutSummary);
    $("checkoutQty")?.addEventListener("input", updateCheckoutSummary);
    $("checkoutWilaya")?.addEventListener("change", updateCheckoutSummary);
    document.querySelectorAll('input[name="checkoutDeliveryType"], input[name="checkoutPaymentMethod"]').forEach((inp) => {
      inp.addEventListener("change", updateCheckoutSummary);
    });

    $("publicCheckoutForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("checkoutSubmitBtn");
      if (btn) btn.disabled = true;
      try {
        const deliveryType =
          document.querySelector('input[name="checkoutDeliveryType"]:checked')?.value === "desk"
            ? "desk"
            : "home";
        const paymentMethod =
          document.querySelector('input[name="checkoutPaymentMethod"]:checked')?.value === "baridi_mob"
            ? "baridi_mob"
            : "cod";
        const payload = {
          productId: $("checkoutProductId")?.value || "",
          qty: Number($("checkoutQty")?.value || 1),
          name: ($("checkoutName")?.value || "").trim(),
          phone: ($("checkoutPhone")?.value || "").trim(),
          wilayaCode: Number($("checkoutWilaya")?.value || 0),
          commune: ($("checkoutCommune")?.value || "").trim(),
          deliveryType,
          paymentMethod,
        };
        const res = await apiJson("/api/public/order", {
          method: "POST",
          silentAuth: true,
          body: JSON.stringify(payload),
        });
        const ord = res.order || {};
        $("publicCheckoutForm")?.classList.add("hidden");
        $("checkoutSuccessBox")?.classList.remove("hidden");
        if ($("checkoutSuccessRef")) $("checkoutSuccessRef").textContent = ord.reference || "#";
        if ($("checkoutSuccessDetails")) {
          const delLabel = ord.deliveryType === "desk" ? "Stop Desk" : "Home Delivery";
          const payLabel = ord.paymentMethod === "baridi_mob" ? "BaridiMob" : "Cash on Delivery (COD)";
          $("checkoutSuccessDetails").textContent =
            `${ord.productName} ×${ord.qty} | ${ord.name} (${ord.phone}) | ${ord.wilaya} — ${ord.commune} (${delLabel}) | ${payLabel} | Total: ${ord.totalPrice} ${ord.currency}`;
        }
        const baridiWrap = $("checkoutBaridiActionWrap");
        if (baridiWrap) {
          baridiWrap.classList.toggle("hidden", ord.paymentMethod !== "baridi_mob");
        }
        if ($("checkoutWhatsappLink") && res.whatsappUrl) {
          $("checkoutWhatsappLink").href = res.whatsappUrl;
        }
        if ($("checkoutSuccessWaNum") && res.whatsappNumber) {
          $("checkoutSuccessWaNum").textContent = res.whatsappNumber;
        }
        if (state.auth?.role === "admin") {
          loadOrdersAndLogs().catch(() => {});
          refreshStatusOnly().catch(() => {});
        }
        showToast("Order submitted!", "success");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    $("checkoutAnotherBtn")?.addEventListener("click", () => {
      $("checkoutSuccessBox")?.classList.add("hidden");
      $("publicCheckoutForm")?.classList.remove("hidden");
      $("publicCheckoutForm")?.reset();
      renderCheckoutForm();
    });

    // Owner Admin: Auth & Client Accounts
    $("saveAuthSettingsBtn")?.addEventListener("click", async () => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            auth: {
              hideIntegrationsForClients: $("authHideIntegrations")?.checked !== false,
              publicDemoEnabled: $("authPublicDemo")?.checked !== false,
              baridiMobWhatsapp: $("authBaridiMobWhatsapp")?.value.trim() || "0652333066",
              adminUsername: $("authAdminUsername")?.value.trim() || "admin",
              baridiMobNote: $("authBaridiMobNote")?.value.trim() || "",
            },
          }),
        });
        await loadPublicStore().catch(() => {});
        populateConfigForms();
        showToast("Auth & checkout settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("createUserForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = ($("newUserUsername")?.value || "").trim();
      const password = ($("newUserPassword")?.value || "").trim();
      try {
        const res = await apiJson("/api/users", {
          method: "POST",
          body: JSON.stringify({
            username,
            password,
            displayName: ($("newUserDisplayName")?.value || "").trim(),
            phone: ($("newUserPhone")?.value || "").trim(),
            notes: ($("newUserNotes")?.value || "").trim(),
            canViewIntegrations: Boolean($("newUserCanViewInteg")?.checked),
          }),
        });
        $("createUserForm")?.reset();
        if ($("newUserCanViewInteg")) $("newUserCanViewInteg").checked = true;
        await loadUsers();
        showToast(`Created isolated account "${res.user?.username}" (PW: ${password})`, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Order Alerts (Telegram, Webhook, Sound & Browser Push)
    $("enablePushAlertsBtn")?.addEventListener("click", async () => {
      if (!("Notification" in window)) {
        showToast("Browser notifications are not supported on this device/browser.", "warning");
        return;
      }
      try {
        const perm = await Notification.requestPermission();
        if (perm === "granted") {
          playNewOrderChime();
          showToast("Browser order alerts enabled!", "success");
        } else {
          showToast("Browser notification permission was denied — use Telegram Alerts instead.", "warning");
        }
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("saveAlertsBtn")?.addEventListener("click", async () => {
      try {
        state.config = await apiJson("/api/config", {
          method: "PUT",
          body: JSON.stringify({
            alerts: {
              telegramBotToken: ($("alertTelegramToken")?.value || "").trim(),
              telegramChatId: ($("alertTelegramChatId")?.value || "").trim(),
              webhookUrl: ($("alertWebhookUrl")?.value || "").trim(),
              browserSoundEnabled: $("alertBrowserSound")?.checked !== false,
            },
          }),
        });
        populateConfigForms();
        showToast("Order alert settings saved", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("testAlertsBtn")?.addEventListener("click", async () => {
      const btn = $("testAlertsBtn");
      if (btn) btn.disabled = true;
      try {
        const res = await apiJson("/api/alerts/test", {
          method: "POST",
          body: JSON.stringify({
            alerts: {
              telegramBotToken: ($("alertTelegramToken")?.value || "").trim(),
              telegramChatId: ($("alertTelegramChatId")?.value || "").trim(),
              webhookUrl: ($("alertWebhookUrl")?.value || "").trim(),
              browserSoundEnabled: $("alertBrowserSound")?.checked !== false,
            },
          }),
        });
        playNewOrderChime();
        if (res.ok) {
          showToast(`Test alert sent via ${res.channels.join(" & ")}!`, "success");
        } else {
          const errs = Object.entries(res.results || {})
            .map(([k, v]) => `${k}: ${v.error || "failed"}`)
            .join(" | ");
          showToast(`Alert failed (${errs})`, "error");
        }
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  async function init() {
    applyTheme(state.theme);
    setupEyeToggles();
    setupVariableChips();
    bindEvents();
    applyLanguage(state.lang);

    try {
      await bootstrapApp();
    } catch (err) {
      if (!String(err.message).includes("401")) {
        showToast(`Failed to load dashboard: ${err.message}`, "error");
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
