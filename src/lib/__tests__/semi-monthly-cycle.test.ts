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

test("4. Kiriman bertahap 1,5jt dulu + 500rb menyusul belum pasti tanggalnya: hitung hari penuh sampai bulan depan", () => {
  const day1 = new Date("2026-11-01T05:00:00.000Z");
  const remFullCycle = calculateRemainingDays(day1, 1, "semi_monthly", 1, null);
  assert.equal(remFullCycle, 30);

  // Saldo riil baru 1.500.000 (500.000 belum datang) -> 1.500.000 / 30 = 50.000/hari
  const limitInitial = calculateAdaptiveDailyLimit(1_500_000, remFullCycle, "none", 0, 0);
  assert.equal(limitInitial.dailyLimit, 50_000);

  // Saat 500.000 benar-benar masuk di pertengahan bulan (tgl 16, sisa saldo 750.000 + 500.000)
  const day16 = new Date("2026-11-16T05:00:00.000Z");
  const remMid = calculateRemainingDays(day16, 1, "semi_monthly", 1, null);
  assert.equal(remMid, 15);
  const limitAfterSusulan = calculateAdaptiveDailyLimit(1_250_000, remMid, "none", 0, 0);
  assert.equal(limitAfterSusulan.dailyLimit, Math.floor(1_250_000 / 15));

  // Payday pada tgl 1 menyarankan 1.500.000, bukan 1.000.000 (bukan dibagi 2)
  const payday1 = getScheduledPaydayInfo({
    monthlyAllowance: 2_000_000,
    firstInstallmentAmount: 1_500_000,
    cycle: "semi_monthly",
    today: day1,
    paydayDay: 1,
    secondPaydayDay: null,
  });
  assert.equal(payday1.isScheduledPayday, true);
  assert.equal(payday1.suggestedAmount, 1_500_000);

  // Tgl 15 tidak memicu payday palsu saat secondPaydayDay null
  const day15 = new Date("2026-11-15T05:00:00.000Z");
  const payday15 = getScheduledPaydayInfo({
    monthlyAllowance: 2_000_000,
    firstInstallmentAmount: 1_500_000,
    cycle: "semi_monthly",
    today: day15,
    paydayDay: 1,
    secondPaydayDay: null,
  });
  assert.equal(payday15.isScheduledPayday, false);

  // Periode Pos Kategori tetap 1 bulan penuh bila tanggal susulan belum pasti
  const curPeriod = getCyclePeriodInfo(day15, "semi_monthly", 1, 1, null);
  assert.equal(curPeriod.periodStart, "2026-11-01");
  assert.equal(curPeriod.periodEnd, "2026-11-30");
  assert.equal(curPeriod.cycleDays, 30);
});

test("5. Kiriman bertahap tidak sama rata (1,5jt + 500rb) dengan tanggal ke-2 pasti", () => {
  const day1 = new Date("2026-11-01T05:00:00.000Z");
  const p1 = getScheduledPaydayInfo({
    monthlyAllowance: 2_000_000,
    firstInstallmentAmount: 1_500_000,
    cycle: "semi_monthly",
    today: day1,
    paydayDay: 1,
    secondPaydayDay: 15,
  });
  assert.equal(p1.suggestedAmount, 1_500_000);
  assert.equal(p1.installmentNumber, 1);

  const day15 = new Date("2026-11-15T05:00:00.000Z");
  const p2 = getScheduledPaydayInfo({
    monthlyAllowance: 2_000_000,
    firstInstallmentAmount: 1_500_000,
    cycle: "semi_monthly",
    today: day15,
    paydayDay: 1,
    secondPaydayDay: 15,
  });
  assert.equal(p2.suggestedAmount, 500_000);
  assert.equal(p2.installmentNumber, 2);
});
