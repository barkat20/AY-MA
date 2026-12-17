import test from "node:test";
import assert from "node:assert/strict";
import {
  WILAYA_TARIFFS,
  adjustDeskTariff,
  adjustHomeTariff,
  findWilayaInText,
  formatWilayaReply,
  isDeliveryPriceInquiry,
} from "../src/deliveryTariffs.js";
import {
  detectSenderGender,
  formatAskWilayaPrompt,
} from "../src/genderDetector.js";
import {
  isOrderMessage,
  isStoreOrderPromptEcho,
} from "../src/orderDetector.js";
import { cloneDefaultConfig } from "../src/config.js";

test("adjustHomeTariff and adjustDeskTariff apply baseline pricing rules", () => {
  assert.equal(adjustHomeTariff(400), 450);
  assert.equal(adjustHomeTariff(700), 650);
  assert.equal(adjustHomeTariff(1100), 1000);

  assert.equal(adjustDeskTariff(9, 250), 300);
  assert.equal(adjustDeskTariff(16, 200), 300);
  assert.equal(adjustDeskTariff(31, 400), 450);
  assert.equal(adjustDeskTariff(52, 0), null);
});

test("formatWilayaReply respects dynamic courier, currency, and custom replyTemplate", () => {
  const cfg = cloneDefaultConfig();
  cfg.delivery.courierName = "Yalidine Express";
  cfg.delivery.replyTemplate = "Zone: {wilayaFr} | Home: {homePrice} {currency} | Desk: {deskPrice} ({courier})";
  cfg.pricing.currencyLabel = "DZD";

  const oran = findWilayaInText("وهران", { config: cfg });
  assert.equal(oran?.code, 31);
  assert.equal(
    formatWilayaReply(oran, cfg),
    "Zone: Oran | Home: 650 DZD | Desk: 450 DZD (Yalidine Express)"
  );
});

test("findWilayaInText supports custom zones added dynamically", () => {
  const cfg = cloneDefaultConfig();
  cfg.delivery.customZones = [
    {
      code: 99,
      nameFr: "Zone Express Paris",
      nameAr: "باريس",
      homePrice: 2500,
      deskPrice: 1800,
      available: true,
      aliases: ["paris", "باريس"],
    },
  ];
  const matched = findWilayaInText("Livraison paris", { config: cfg });
  assert.equal(matched?.code, 99);
  assert.equal(matched?.homePrice, 2500);
});

test("isDeliveryPriceInquiry respects delivery.enabled flag", () => {
  const cfg = cloneDefaultConfig();
  assert.equal(isDeliveryPriceInquiry("سعر التوصيل", cfg), true);
  cfg.delivery.enabled = false;
  assert.equal(isDeliveryPriceInquiry("سعر التوصيل", cfg), false);
});

test("detectSenderGender and dynamic formatAskWilayaPrompt", async () => {
  const cfg = cloneDefaultConfig();
  cfg.delivery.askPrompts = {
    male: "Where to brother?",
    female: "Where to sister?",
    neutral: "Which city?",
  };
  assert.equal(
    formatAskWilayaPrompt(
      await detectSenderGender({ text: "راني حابة نعرف سعر التوصيل" }),
      cfg
    ),
    "Where to sister?"
  );
  assert.equal(
    formatAskWilayaPrompt(
      await detectSenderGender({ profile: { first_name: "Yacine" } }),
      cfg
    ),
    "Where to brother?"
  );
});

test("isOrderMessage detects orders and customOrderKeywords", () => {
  const cfg = cloneDefaultConfig();
  cfg.messaging.customOrderKeywords = ["je confirme ma commande"];
  assert.equal(isOrderMessage("0550 12 34 56", cfg), true);
  assert.equal(isOrderMessage("Je confirme ma commande svp", cfg), true);
  assert.equal(isOrderMessage("كم السعر؟", cfg), false);
  assert.equal(
    isStoreOrderPromptEcho("لتأكيد الطلبية\nالاسم\nالولاية و البلدية"),
    true
  );
});
