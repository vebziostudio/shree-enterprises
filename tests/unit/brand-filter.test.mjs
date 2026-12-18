import test from "node:test";
import assert from "node:assert/strict";
import { PARTNER_BRANDS } from "../../src/data/catalog.js";
import { filterBrands } from "../../src/scripts/brand-filter.js";

test("catalog includes all 12 required partner brands with AVG Authorized Reseller badge", () => {
  assert.equal(PARTNER_BRANDS.length, 12);
  const names = PARTNER_BRANDS.map((b) => b.name);
  for (const expected of [
    "Dell", "HP", "Logitech", "Lenovo", "Microsoft", "Compaq",
    "D-Link", "BenQ", "Creative", "Intel", "AVG", "Cisco Systems",
  ]) {
    assert.ok(names.includes(expected), `Missing partner brand: ${expected}`);
  }
  const avg = PARTNER_BRANDS.find((b) => b.id === "avg");
  assert.equal(avg?.badge, "Authorized Reseller");
});

test("filterBrands filters accurately by category", () => {
  const networking = filterBrands(PARTNER_BRANDS, { category: "networking" });
  assert.deepEqual(networking.map((b) => b.id), ["d-link", "cisco-systems"]);

  const software = filterBrands(PARTNER_BRANDS, { category: "software" });
  assert.deepEqual(software.map((b) => b.id), ["microsoft", "avg"]);
});

test("filterBrands matches product keywords case-insensitively", () => {
  const antivirus = filterBrands(PARTNER_BRANDS, { category: "all", query: "ANTIVIRUS" });
  assert.deepEqual(antivirus.map((b) => b.id), ["avg"]);

  const cpu = filterBrands(PARTNER_BRANDS, { category: "hardware", query: "processor" });
  assert.deepEqual(cpu.map((b) => b.id), ["intel"]);
});

test("filterBrands returns empty array for unmatched queries (empty state trigger)", () => {
  const none = filterBrands(PARTNER_BRANDS, { category: "all", query: "nonexistent-brand-xyz" });
  assert.equal(none.length, 0);
});

