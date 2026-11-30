import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateAdaptiveDailyLimit,
  calculateRemainingDays,
  getScheduledPaydayInfo,
} from "../finance";
import { getCyclePeriodInfo, getPreviousCyclePeriodInfo } from "../category-pots";

test("1. Siklus 2x sebulan (semi_monthly): sisa hari hanya dihitung sampai termin kirim berikutnya", () => {
  // 1 Nov 2026 (WIB) -> termin 1 (tgl 1 s/d tgl 14, kiriman ke-2 tgl 15) = 14 hari
  const day1 = new Date("2026-11-01T05:00:00.000Z"); // 12:00 WIB
  const remDay1 = calculateRemainingDays(day1, 1, "semi_monthly", 1, 15);
  assert.equal(remDay1, 14);

  // Dengan saldo setengah kiriman (Rp 750.000), batas harian = 750.000 / 14 = Rp 53.571
  const limitDay1 = calculateAdaptiveDailyLimit(750_000, remDay1, "none", 0, 0);
  assert.equal(limitDay1.dailyLimit, Math.floor(750_000 / 14));

  // 14 Nov 2026 -> besok tgl 15 kiriman ke-2, sisa hari = 1
  const day14 = new Date("2026-11-14T05:00:00.000Z");
  assert.equal(calculateRemainingDays(day14, 1, "semi_monthly", 1, 15), 1);

  // 15 Nov 2026 -> termin 2 (tgl 15 s/d tgl 30 Nov, kiriman berikutnya tgl 1 Des) = 16 hari
  const day15 = new Date("2026-11-15T05:00:00.000Z");
  assert.equal(calculateRemainingDays(day15, 1, "semi_monthly", 1, 15), 16);
});

test("2. Payday 2x sebulan menyarankan setengah kiriman di masing-masing tanggal", () => {
  const day1 = new Date("2026-11-01T05:00:00.000Z");
  const info1 = getScheduledPaydayInfo({
    monthlyAllowance: 1_500_000,
    cycle: "semi_monthly",
    today: day1,
    paydayDay: 1,
    secondPaydayDay: 15,
  });
  assert.equal(info1.isScheduledPayday, true);
  assert.equal(info1.suggestedAmount, 750_000);
  assert.equal(info1.installmentNumber, 1);

  const day15 = new Date("2026-11-15T05:00:00.000Z");
  const info2 = getScheduledPaydayInfo({
    monthlyAllowance: 1_500_000,
    cycle: "semi_monthly",
    today: day15,
    paydayDay: 1,
    secondPaydayDay: 15,
  });
  assert.equal(info2.isScheduledPayday, true);
  assert.equal(info2.suggestedAmount, 750_000);
  assert.equal(info2.installmentNumber, 2);

  // Tanggal biasa tidak memicu payday
  const day10 = new Date("2026-11-10T05:00:00.000Z");
  const info10 = getScheduledPaydayInfo({
    monthlyAllowance: 1_500_000,
    cycle: "semi_monthly",
    today: day10,
    paydayDay: 1,
    secondPaydayDay: 15,
  });
  assert.equal(info10.isScheduledPayday, false);
});

test("3. Periode Jatah Kategori terpisah rapi antara termin 1 dan termin 2 pada 2x sebulan", () => {
  const termin2Day = new Date("2026-11-15T05:00:00.000Z");
  const cur = getCyclePeriodInfo(termin2Day, "semi_monthly", 1, 1, 15);
  assert.equal(cur.periodStart, "2026-11-15");
  assert.equal(cur.periodEnd, "2026-11-30");
  assert.equal(cur.cycleDays, 16);
  assert.equal(cur.remainingDays, 16);

  const prev = getPreviousCyclePeriodInfo(termin2Day, "semi_monthly", 1, 1, 15);
  assert.equal(prev.periodStart, "2026-11-01");
  assert.equal(prev.periodEnd, "2026-11-14");
  assert.equal(prev.cycleDays, 14);
});
