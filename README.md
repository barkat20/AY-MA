# AY-MA — Dynamic Meta Business Suite Auto-Reply & Sales Platform

**AY-MA** is a turnkey, white-label, fully dynamic AI messaging & sales automation platform for **Facebook Messenger**, **Instagram Direct Messages**, and **Post Comments**.

Unlike static bots, **everything in AY-MA is configurable directly from the Admin Dashboard** — no code edits or `.env` file editing required:
- **APIs & Integrations Hub**: Enter and test your Meta Page Token, Instagram Token, App Secret, Verify Token, Gemini API Key, OpenAI API Key, and Public HTTPS URL right in the dashboard.
- **Dynamic Product Catalog & Pricing**: Add one or multiple products with custom prices, currency (`DA`, `دج`, `€`, `$`, etc.), variants, trigger keywords, custom written replies, and per-product voice messages.
- **Dynamic Voice & Messaging Flows**: Upload multiple audio files, switch active voice notes, choose reply order (`text_then_voice`, `voice_then_text`, `text_only`, `voice_only`), customize comment replies, cooldowns, and human-takeover timers.
- **Dynamic Delivery Zones & Tariffs**: Preloaded with all 58 Algerian wilayas (DHD baseline) with full editing, custom zones/cities, courier name, customizable reply templates, gender-aware location prompts, and bulk price adjustments.
- **Order Capture & Activity Logs**: Automatically extracts customer order details (name, phone, wilaya, address) silently, persists them to disk, lets you manage order statuses, and exports orders to CSV.
- **White-Label Branding & Legal Pages**: Customize store name, agent name, contact email, and dynamic `/privacy` & `/data-deletion` pages for Meta App Review.

## Quick Start

```bash
npm install
npm start
```

Open `http://localhost:3000` to configure APIs, products, pricing, voice notes, and delivery tariffs directly in the dashboard.

## Tests

```bash
npm test
```
