# AY-MA — Complete App Documentation

**AY-MA** is a multi-tenant, white-label AI Sales & Messaging Automation Platform built for **Facebook Messenger**, **Instagram Direct Messages**, and **Post Comments**, specifically tailored for Algerian e-commerce (**Algerian Darija / Arabic / French / English**), **58-wilaya delivery pricing**, **DHD Stop Desk filtering**, **AI Darija Voice Generation & Voice Listening**, **Live Courier Tracking**, and **SaaS Client Accounts**.

---

## 1. System Architecture & How Everything Works

```mermaid
flowchart LR
    Cust["Customer (Messenger / IG / Web Simulator)"] -->|Text or Voice Note| Router["Server Router (src/server.js)"]
    Router -->|Webhook /u/:username| TenantCfg["Tenant Config (config.js + store.js)"]
    Router -->|Public Demo / Owner| OwnerCfg["Owner Config (config/ayma.json)"]
    Cust -->|Audio / Mic| VL["Voice Listener (voiceListener.js)"]
    VL -->|Transcript / Intent| Brain["AI Brain & Detector (detector.js)"]
    Brain -->|Analyzes History, Products, Rules, Tariffs| Decision["Action & Reply Text"]
    Decision -->|Text + Voice Mode| VG["Darija Voice Generator (voiceGenerator.js)"]
    VG -->|Azure / Gemini / ElevenLabs / OpenAI| Reply["Send Reply + Audio to Customer"]
    Decision -->|Order Intent| OrderStore["Order Capture + Alerts (Telegram / Webhook / Sound)"]
    OrderStore -->|Tracking Number| Courier["Courier Tracker (DHD / Yalidine / ZR / Maystro)"]
```

### Core Source Modules (`src/`)

| Module | File | Responsibility |
| :--- | :--- | :--- |
| **HTTP Server & API** | `src/server.js` | Express server, SaaS auth routes, multi-tenant webhooks, rate limiting, REST APIs, and static frontend (`public/`). |
| **Config & Storage** | `src/config.js`, `src/store.js` | Persistent JSON storage (`config/ayma.json`, `data/tenants/<id>/`, `data/orders.json`), default templates, and tenant isolation. |
| **Auth & Roles** | `src/auth.js` | `scrypt` password hashing, HMAC-SHA256 signed session tokens, token revocation store, Owner vs Client vs Guest role enforcement. |
| **AI Brain & Intent Engine** | `src/detector.js`, `src/orderDetector.js`, `src/genderDetector.js` | Multi-turn conversation memory, intent classification (`price`, `delivery`, `ask_wilaya`, `custom_rule`, `track_order`, `order`, `smart_faq`, `general`), Darija normalization, and gender detection. |
| **Voice Generator (TTS)** | `src/voiceGenerator.js` | Algerian Darija number & price converter (`2950 DA` -> spoken Darija), anti-hallucination guard, audio caching, and multi-engine TTS (`Azure ar-DZ`, `Gemini TTS`, `ElevenLabs`, `OpenAI`). |
| **Voice Listener (STT/Audio)** | `src/voiceListener.js` | Understands incoming customer voice notes via Gemini audio understanding; tracks repeated unclear notes per sender (`first unclear -> polite reply`, `second unclear -> stay silent`). |
| **Delivery & Communes** | `src/deliveryTariffs.js`, `src/algeriaCommunes.js`, `src/algeriaCities.json` | 58-wilaya Home & Stop Desk pricing, baseline rules, 1,541 Algerian communes, and DHD Stop Desk commune filtering. |
| **Courier Tracking** | `src/courierTracker.js` | Live parcel tracking across DHD/Ecotrack, Yalidine, ZR Express, Maystro, or Custom REST APIs, plus timeline formatting. |
| **Meta Integration** | `src/metaClient.js`, `src/webhookHandler.js` | Signature verification (`X-Hub-Signature-256`), Messenger/IG reply delivery, post comment replies, media URL resolution. |

---

## 2. User Roles & Access Control

AY-MA supports three distinct access levels:

1. **Guest (Public Visitor — Not Logged In)**
   - Can access **Chat Simulator** (to test AY-MA AI text & voice replies live) and **Order / Commander AY-MA** (public checkout form with Cash on Delivery & BaridiMob WhatsApp payment).
   - Cannot see Owner API keys, Orders, Logs, Clients, Products, or Integrations.
   - If the Owner enables `Show APIs & Integrations Tab only to Owner Admin` (`hideIntegrationsFromPublic`) or disables `Public Demo`, access is further restricted.

2. **Client Account (Created by Owner in Clients & Auth)**
   - Starts with a **completely blank workspace** (empty product catalog, empty API keys, default 58-wilaya delivery baseline).
   - Never inherits Owner API keys or `.env` secrets, and never sees Owner orders, logs, or other clients' media/configs.
   - Gets an isolated Meta webhook URL: `https://<host>/webhook/u/<username>` and isolated audio media paths `/media/t/<tenantId>/...`.
   - Can configure their own **Overview**, **Chat Simulator**, **Products**, **AI & Messaging**, **Delivery**, **Brand**, and (if permitted by `canViewIntegrations`) **APIs & Integrations**.
   - Blocked (`403 Forbidden`) from Owner-only sections: **Orders & Logs**, **Order / Commander**, **Clients & Auth**, and **Instant Order Alerts**.

3. **Owner Admin (`aymen_barkat`)**
   - Full access to all 10 tabs, including **APIs & Integrations**, **Orders & Logs**, **Instant Order Alerts**, **Public Checkout**, and **Clients & Auth**.

---

## 3. All 10 Dashboard Tabs & Every Option Explained

### Tab 1: Overview (`#tab-overview`)
* **Master Hero Card**: Shows Store Name (`#heroStoreName`), active AI/Bot status badge, **Quick Test** shortcut to Simulator, and **Pause / Resume Bot** (`#heroToggleBtn`) master switch.
* **KPI Cards**:
  * Messages Handled, Replies Sent, Captured Orders (Owner only), Active Products, Active Wilayas.
* **System Health Checks**: Live status indicators for Facebook Token, Instagram Token, Gemini/OpenAI Key, Delivery Tariffs, and Voice Setup.
* **Recent Activity Logs** (Owner only): Quick preview of the latest automated messages and webhook events.
* **Backup & Restore**:
  * `Include API Secrets in export` (`#exportIncludeSecrets`): Choose whether downloaded `.json` backups contain secret keys or strip them.
  * **Export Config JSON**, **Import Config JSON**, **Reset to Defaults**.

---

### Tab 2: Chat Simulator (`#tab-simulator`)
Interactive WhatsApp/Messenger-style test studio with AI inspection:
* **Channel (`#simChannel`)**: `Instagram DM` or `Facebook Messenger`.
* **Simulated Gender (`#simGender`)**: `Auto` (detects from name/text), `Male`, or `Female` (changes Darija replies like خويا vs أختي).
* **Voice Override (`#simVoiceMode`)**:
  * `Saved Setting` (uses your Messaging settings)
  * `AI Darija Voice (Female)` / `AI Darija Voice (Male)`
  * `Uploaded Audio` (static recorded MP3/OGG file)
  * `Text Only`
* **Quick Test Chips (`#simQuickChips`)**: 1-click Darija, French, Arabic, and AY-MA product prompts.
* **Welcome Card & Starters**: Guided starter scenarios when starting a fresh conversation.
* **2-Row Chat Dialog Box (`#simForm`)**:
  * Full-width multi-line message composer (`#simInput`) supporting Darija, Arabic, French, and English.
  * **`📎 Audio` (`#simVoiceUploadBtn`)**: Upload any `.mp3`, `.ogg`, `.m4a`, `.wav`, `.mp4`, `.webm`, `.opus`, `.aac` voice note to test AI audio listening.
  * **`🎙️ Mic` (`#simMicRecordBtn`)**: Record a live voice note directly from your phone or PC microphone (with timer bar, Cancel, and Stop & Send). *Note: On Android Chrome, close floating chat bubbles/screen overlays or pre-allow Mic in Site Settings to prevent Android's overlay permission block.*
  * **`Send ➤` (`#simSendBtn`)**: Sends text (or `Enter` to send, `Shift+Enter` for a new line).
* **Guest Order CTA Banner (`#guestOrderBanner`)**: After testing at least once, guests see quick actions to proceed to **Order Now (COD / BaridiMob)** or **Sign In**.
* **AI Decision Inspector (`#simInspector`)**: Shows exact detected `Intent`, `Language`, `Gender`, `Matched Product`, `Matched Wilaya`, `Voice Action`, and `AI Notes` for every reply.

---

### Tab 3: Order / Commander AY-MA (`#tab-checkout`)
Customer order checkout form (accessible to Guests & Owner Admin):
* **Payment Method (First Choice)**:
  * **Cash on Delivery (COD / الدفع عند الاستلام)**: Shows full delivery & commune form, calculates exact total = `(Product Price × Qty) + Delivery Fee`, and captures the order into AY-MA + triggers instant alerts.
  * **BaridiMob (CCP / بريدي موب)**: Automatically hides the shipping address fields and provides a direct **1-click WhatsApp button** to `0652333066` (configurable in Clients & Auth) with pre-filled product/quantity message.
* **Product & Quantity (`#checkoutProductId`, `#checkoutQty`)**: Auto-syncs unit price and live order summary.
* **Customer Info (`#checkoutName`, `#checkoutPhone`)**: Full name + Algerian phone validation.
* **Delivery Type**: `Home Delivery (À domicile)` vs `Stop Desk (Bureau DHD)`.
* **Wilaya & Commune (`#checkoutWilaya`, `#checkoutCommune`)**:
  * All **58 Algerian Wilayas** & **1,541 Communes**.
  * When **Stop Desk** is selected, `#checkoutCommune` dynamically filters to **only communes that have a DHD Stop Desk bureau** (or shows a notice if that wilaya only supports Home delivery).

---

### Tab 4: Products & Prices (`#tab-products`)
Dynamic multi-product catalog (`+ Add Product` modal):
* **Product Name (`#prodName`)**, **Unit Price (`#prodPrice`)**, **Variants / Colors / Sizes (`#prodVariants`)**.
* **Trigger Keywords (`#prodKeywords`)**: Comma-separated words in Darija/Arabic/FR/EN so the AI detects which product the customer is asking about.
* **Description / AI Context (`#prodDescription`)**: Detailed info injected into the AI prompt when answering product questions.
* **Custom Price Reply Text (`#prodPriceReplyText`)**: Optional override using template variables (`{productName}`, `{price}`, `{priceAlf}`, `{currency}`, `{variants}`, `{storeName}`).
* **Per-Product Voice (`#prodVoiceFile`, `#prodVoiceUrl`)**: Attach an existing uploaded audio file or external audio URL specifically for this product.
* **Product Image URL (`#prodImageUrl`)**, **Active (`#prodActive`)**, **Default Product (`#prodIsDefault`)**.

---

### Tab 5: AI & Messaging (`#tab-messaging`)
Complete control over AI behavior, Darija Voice Generation, Voice Listening, Custom Rules, and Comments:

#### A. Algerian Darija Voice Generator
* **Enable Voice Generator (`#vgEnabled`)**: Master switch for AI-generated spoken replies.
* **TTS Engine (`#vgProvider`)**:
  * `Auto Best Available`: Azure DZ -> ElevenLabs -> Gemini -> OpenAI failover.
  * `Azure Neural (Native Algerian ar-DZ)`: `Amina (Female)`, `Ismael (Male)`.
  * `Gemini AI Voice`: `Aoede`, `Kore`, `Leda`, `Zephyr` (Female) and `Puck`, `Charon`, `Fenrir`, `Orus` (Male).
  * `ElevenLabs`: `Sarah`, `Charlotte`, `Lily` (Female), `George`, `Daniel`, `Liam` (Male), or custom cloned `#vgCustomVoiceId`.
  * `OpenAI Expressive TTS`: `Coral`, `Nova`, `Shimmer` (Female) and `Ash`, `Onyx`, `Echo` (Male).
* **Voice Tone (`#vgDarijaTone`)**: `Friendly & Warm Store Owner`, `Energetic & Upbeat Promo`, `Calm & Polite Boutique Advisor`.
* **Speaking Rate (`#vgSpeakingRate`)**: `-10%`, `0%`, `+10%`.
* **Darija Pronunciation Options**:
  * `Auto-optimize numbers into spoken Darija` (`#vgOptimizeDarija`) — converts numbers like `3200 DA` or `2950 دج` accurately (e.g., `ألفين وتسمية وخمسين`) and strips `دج`/`DA` confusion.
  * `AI Rewrite to natural Algerian Darija` (`#vgUseAiRewrite`) — includes strict anti-hallucination numeric checks so rewrites never alter prices (`2950` vs `3950`).
* **Voice Script Template (`#vgScriptTemplate`)**, **Live Voice Preview (`#vgPreviewPrice`, `#vgPreviewBtn`)**, and **Fallback to Static Audio (`#vgFallbackStatic`)**.

#### B. Static Audio & Channels
* **Upload Audio Files (`#voiceBrowseBtn`, `#voiceFileInput`)**: Upload `.mp3`, `.ogg`, `.m4a`, `.wav`, `.opus` files, preview, set active, or delete.
* **External Audio URL (`#msgVoiceUrl`)**: Direct `.mp3`/`.ogg` CDN link.
* **Active Channels**: Toggle **Facebook Messenger (`#chanFacebook`)** and **Instagram DM (`#chanInstagram`)**.
* **Default Send Order (`#msgSendOrder`)**: `Text then Voice Note`, `Voice Note then Text`, `Text Only`, or `Voice Only`.

#### C. Per-Intent Delivery & Reply Mode
Choose independently for each intent (`Text Only`, `Voice Only`, `Both`):
* **Price & Delivery Inquiry (`#intentModeDelivery`)**
* **Ask Customer Wilaya (`#intentModeAskWilaya`)**
* **Smart AI FAQ (`#intentModeSmartFaq`)**
* **General / Greeting (`#intentModeGeneral`)**

#### D. Price Reply & Timers
* **Default Price Reply Template (`#msgPriceReplyText`)** with clickable variable chips: `{productName}`, `{price}`, `{priceAlf}`, `{currency}`, `{variants}`, `{storeName}`.
* **Customer Reply Cooldown Minutes (`#msgCooldownMinutes`)**: Prevents spamming the same customer with duplicate automated replies.
* **Human Takeover Pause Minutes (`#msgTakeoverMinutes`)**: Automatically pauses the bot when a human agent replies manually in Messenger/Instagram.

#### E. Custom AI Reply Rules & Full Conversation AI Mode
* **Analyze full conversation before replying (`#msgAnalyzeBeforeReply`)**: Keeps short-term conversation memory so the AI never re-asks information the customer already gave (like wilaya or product).
* **Full AI Conversation Mode (`#fullAiEnabled`, `data-full-mode`)**: Lets the AI handle open-ended sales conversations across your product catalog using `Message Only`, `Voice Only`, or `Both`.
* **Custom Reply Rules (`+ Add Rule` modal)**:
  * Define Rule Name, Enabled toggle, Condition / Trigger prompt (`#ruleCondition`), Keywords (`#ruleKeywords`), Response Mode (`text_only` / `voice_only` / `both`), Send Order, Text Reply (`#ruleReplyText`), Voice Source / Gender / Script (`#ruleVoiceScript`), and Context Analysis toggle (`#ruleAiAnalyzeContext`).

#### F. Incoming Voice Listener (`#vlEnabled`)
* Listens to customer voice notes using Gemini fast audio understanding (`thinkingBudget: 0`, single-pass reply).
* **Unclear Audio Behavior**:
  * On the **1st** genuinely unclear voice note, replies gently (`#vlUnclearReplyText`) in Text Only, Voice Only, or Both (`#vlUnclearResponseMode`).
  * On the **2nd** consecutive unclear voice note, stays silent to avoid annoying the customer.
  * API/timeout errors never trigger false "unclear" strikes.

#### G. Comments Automation & Custom Keywords
* **Auto-Reply to Post Comments (`#msgReplyToComments`)**, **Comment Reply Text (`#msgCommentReplyText`)**.
* **Comment Polling Fallback (`#msgCommentPollingEnabled`, `#msgCommentPollIntervalSeconds`)**, **Activate FB Comment Webhook (`#btnSubComments`)**, and **Scan Recent Comments Now (`#btnScanComments`)**.
* **Custom Order Keywords (`#msgCustomOrderKeywords`)** & **Ignore Keywords (`#msgIgnoreKeywords`)**.

---

### Tab 6: Delivery & Tariffs (`#tab-delivery`)
* **General Delivery Settings**:
  * `Enable Delivery Inquiry Replies` (`#delivEnabled`)
  * `Courier Name` (`#delivCourierName`, e.g., `DHD Livraison`)
  * `Stop Desk Unavailable Label` (`#delivDeskUnavailableLabel`, e.g., `غير متوفر`)
  * `Delivery Reply Template` (`#delivReplyTemplate`), `Unavailable Wilaya Message` (`#delivUnavailableMessage`)
  * **Gender-Aware Ask-Wilaya Prompts**: Male (`#delivAskMale`), Female (`#delivAskFemale`), Neutral (`#delivAskNeutral`).
* **Bulk Price Tools**:
  * Adjust all wilayas by `+/- DA` (`#bulkDeltaHome`, `#bulkDeltaDesk`), set a Flat Rate (`#bulkFlatHome`, `#bulkFlatDesk`), or Reset All Zones to Defaults.
* **Custom Delivery Zone Form**: Add sub-cities/communes (e.g., `Cheraga / الشراقة`) with custom aliases, Home price, and Desk price.
* **58-Wilaya Table**: Search, filter (`All`, `Home Only`, `Desk Available`), inline-edit any wilaya price, or delete custom zones.

---

### Tab 7: APIs & Integrations (`#tab-integrations`)
*(Visible only to Owner Admin, or Clients if permitted)*
* **Webhook & Base URL**:
  * Auto-generated **Webhook Callback URL** (`/webhook` for Owner, `/webhook/u/<username>` for Clients), **Verify Token**, **Public HTTPS Base URL**, and **Legacy Admin Secret**.
* **Meta (Facebook Messenger & Instagram DM)**:
  * App Secret, Facebook Page ID, Graph API Version (`v21.0`), Page Access Token, Instagram Business Account ID, Instagram Graph API toggle, IG Access Token, plus **Test Facebook** & **Test Instagram** buttons.
* **AI Provider & Models**:
  * Preferred AI Provider: `Auto (Gemini -> OpenAI -> Keywords)`, `Google Gemini`, `OpenAI`, `Keyword-only`.
  * **Gemini API Key** + **Load My Models** (`#loadGeminiModelsBtn`) to dynamically fetch models from Google AI Studio for both **Chat Model (`#integGeminiModel`)** and **TTS Model (`#integGeminiTtsModel`)**.
  * **OpenAI API Key** + **OpenAI Model (`#integOpenaiModel`)**, plus **Test Gemini** & **Test OpenAI** buttons.
* **Voice Generator APIs**:
  * **Azure Speech Key** & **Region** (`francecentral`) + Test button.
  * **ElevenLabs API Key** & **Model** (`eleven_multilingual_v2`) + Test button.
* **Delivery Company API (Live Tracking)**:
  * Enable Tracking (`#integCourierEnabled`), Auto-reply tracking in chat (`#integCourierAutoNotify`), Provider Presets (`DHD Livraison / Ecotrack`, `Yalidine Express`, `ZR Express (ProColis)`, `Maystro Delivery`, `Custom Courier REST API`), Base URL, API ID, URL Template, API Token, and Test Courier button.

---

### Tab 8: Orders & Logs (`#tab-orders`) *(Owner Admin Only)*
* **Orders Management**:
  * Search orders (`#ordersSearch`), filter by status (`#ordersStatusFilter`), **+ Add / Track Order**, **📍 Track Code (`#quickTrackInput`)** for live courier timeline modal (`Copy Status Message` / `Send Update to Customer`), inline status updates, delete, and **Export CSV**.
* **Instant Order Alerts (Phone & PC)**:
  * **Telegram Bot Alerts**: Paste Bot Token (`#alertTelegramToken`) + Chat ID (`#alertTelegramChatId`) to receive instant order notifications on your phone via Telegram.
  * **Custom Webhook URL (`#alertWebhookUrl`)**: Discord, Slack, Make, or Zapier notifications.
  * **Browser Push Notifications (`#enablePushAlertsBtn`)** + **Dashboard Sound Chime (`#alertBrowserSound`)** (polls every 15 seconds while dashboard is open).
  * **📨 Test Alert (`#testAlertsBtn`)** to verify Telegram/Webhook/Browser alerts immediately.
* **Live Activity Logs**: View, refresh, or clear webhook/AI activity logs.

---

### Tab 9: Brand & Legal (`#tab-brand`)
* Customize **Agent / Bot Name** (`#brandAgentName`), **Store Name** (`#brandStoreName`), **Store Tagline**, **Contact Email**, **Primary Brand Color** (`#brandPrimaryColor` + live CSS theming), and **UI Language** (`English`, `Français`, `العربية` with automatic RTL layout).
* Customize **Privacy Policy** (`#brandPrivacyText` -> served at `/privacy`) and **Data Deletion Instructions** (`#brandDataDeletionText` -> served at `/data-deletion`) for Meta App Review.

---

### Tab 10: Clients & Auth (`#tab-users`) *(Owner Admin Only)*
* **Access Control & Checkout Settings**:
  * `Hide APIs & Integrations tab from non-admin guests` (`#authHideIntegrations`)
  * `Enable Public Chat Simulator & Checkout for guests` (`#authPublicDemo`)
  * `Owner Admin Username` (`#authAdminUsername`, default `aymen_barkat`)
  * `BaridiMob WhatsApp Number` (`#authBaridiMobWhatsapp`) & `BaridiMob Customer Note` (`#authBaridiMobNote`).
* **Client Account Management**:
  * Create isolated client accounts (`Username`, `Password`, `Display Name`, `Phone`, `Notes`, and `Allow APIs & Integrations tab` toggle).
  * Edit permissions, reset passwords, view client webhook URLs, or delete accounts.

---

## 4. Key REST API Endpoints

| Category | Method & Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| **System** | `GET /health`, `GET /privacy`, `GET /data-deletion` | Public | Health check & Meta legal pages |
| **Webhooks** | `GET/POST /webhook`, `GET/POST /webhook/u/:username` | Public (Meta HMAC) | Owner & per-client Meta webhooks |
| **Media** | `GET /media/:filename`, `GET /media/t/:tenantId/:filename` | Public | Serves static & generated audio files |
| **Auth** | `GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/setup-admin` | Public / Session | Authentication & session management |
| **Users** | `GET/POST /api/users`, `PATCH/DELETE /api/users/:id` | Owner Admin | Create & manage client SaaS accounts |
| **Checkout** | `GET /api/public/store`, `GET /api/public/communes`, `POST /api/public/order` | Public | Storefront info, 1,541/DHD communes, submit order |
| **Config** | `GET/PUT /api/config`, `POST /api/toggle`, `GET/POST /api/config/export\|import\|reset` | Authenticated | Tenant config, bot toggle, JSON backup |
| **Integrations** | `POST /api/integrations/test`, `POST /api/integrations/gemini/models`, `POST /api/integrations/courier/test` | Integrations Access | Test Meta, Gemini, OpenAI, Azure, ElevenLabs, Courier |
| **Voice** | `GET /api/voice/catalog`, `POST /api/voice/generate`, `GET/POST/DELETE /api/voice` | Authenticated | Voice catalog, Darija TTS preview, audio uploads |
| **Products** | `GET/POST /api/products`, `PUT/DELETE /api/products/:id` | Authenticated | Multi-product catalog management |
| **Tariffs** | `GET/PUT /api/tariffs`, `POST /api/tariffs/bulk`, `POST/DELETE /api/tariffs/zones` | Authenticated | 58-wilaya prices, bulk updates, custom zones |
| **Orders & Alerts** | `GET/POST /api/orders`, `PATCH/DELETE /api/orders/:id`, `POST /api/orders/:id/track`, `GET /api/tracking/:code`, `GET /api/orders/export.csv`, `POST /api/alerts/test` | Owner Admin | Orders CRUD, live courier tracking, CSV, Telegram test |
| **Simulator** | `POST /api/simulate`, `POST /api/simulate/voice`, `POST /api/simulate/reset` | Demo / Authenticated | Text & audio/microphone chat simulation |

---

## 5. Deployment & Running Locally

### Local Startup (Windows / Linux)
```bash
npm install
npm start
```
Open `http://localhost:3000`. Run the automated test suite with:
```bash
npm test
```

### Production (Render)
Configured via `render.yaml`:
- Start command: `npm start`
- Health check: `/health`
- Set `PUBLIC_BASE_URL` to your HTTPS URL (e.g. `https://ay-ma.onrender.com`) so voice audio URLs and Meta webhook callbacks resolve over HTTPS.
