import test from "node:test";
import assert from "node:assert/strict";
import {
  summarizeAccountBalances,
  getPreferredSpendableAccount,
  calculateAdaptiveDailyLimit,
} from "../finance";

test("1. Rekening/E-Wallet Tempat Nabung (isSavings) tidak dihitung ke Total Saldo atau Batas Harian", () => {
  const accounts = [
    { id: "acc-cash", name: "Dompet Tunai", balance: 150_000, isDefault: true, isSavings: false },
    { id: "acc-bank", name: "BCA Harian", balance: 450_000, isDefault: false, isSavings: false },
    { id: "acc-save-1", name: "SeaBank Tabungan", balance: 3_000_000, isDefault: false, isSavings: true },
    { id: "acc-save-2", name: "GoPay Nabung", balance: 1_200_000, isDefault: false, isSavings: true },
  ];

  const summary = summarizeAccountBalances(accounts);
  assert.equal(summary.spendableBalanceTotal, 600_000);
  assert.equal(summary.savingsAccountsBalanceTotal, 4_200_000);
  assert.equal(summary.allAccountsBalanceTotal, 4_800_000);
  assert.equal(summary.spendableAccounts.length, 2);
  assert.equal(summary.savingsAccounts.length, 2);

  // Batas harian dihitung dari spendableBalanceTotal (600.000), bukan 4.800.000
  const adaptive = calculateAdaptiveDailyLimit(summary.spendableBalanceTotal, 10, "none", 0, 0);
  assert.equal(adaptive.dailyLimit, 60_000);
  assert.equal(adaptive.spendableBalance, 600_000);
});

test("2. Jika semua rekening aktif bersaldo 0 dan saldo hanya ada di Tempat Nabung, Total Saldo & Batas Harian tetap 0", () => {
  const accounts = [
    { id: "acc-cash", balance: 0, isDefault: true, isSavings: false },
    { id: "acc-save", balance: 5_000_000, isDefault: false, isSavings: true },
  ];

  const summary = summarizeAccountBalances(accounts);
  assert.equal(summary.spendableBalanceTotal, 0);
  assert.equal(summary.savingsAccountsBalanceTotal, 5_000_000);

  const adaptive = calculateAdaptiveDailyLimit(summary.spendableBalanceTotal, 15, "none", 0, 0);
  assert.equal(adaptive.dailyLimit, 0);
});

test("3. Rekening default pembayaran memprioritaskan rekening non-tabung", () => {
  const accounts = [
    { id: "acc-save", balance: 2_000_000, isDefault: true, isSavings: true },
    { id: "acc-ewallet", balance: 100_000, isDefault: false, isSavings: false },
  ];

  const preferred = getPreferredSpendableAccount(accounts);
  assert.equal(preferred?.id, "acc-ewallet");
});
