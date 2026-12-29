import test from "node:test";
import assert from "node:assert/strict";
import { compoundInterest, debtPayoff, savingsGoal } from "../public/calc.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} != ${b}`);

test("interés compuesto coincide con valores conocidos", () => {
  near(compoundInterest({ initial: 1000, monthly: 0, annualRate: 12, years: 1 }).total, 1126.83);
  near(compoundInterest({ initial: 0, monthly: 100, annualRate: 12, years: 1 }).total, 1268.25);
  near(compoundInterest({ initial: 100, monthly: 10, annualRate: 0, years: 1 }).total, 220);
});

test("la meta de ahorro es la inversa del interés compuesto", () => {
  const { monthly } = savingsGoal({ goal: 5000, initial: 500, annualRate: 3, months: 24 });
  near(compoundInterest({ initial: 500, monthly, annualRate: 3, years: 2 }).total, 5000);
  assert.equal(savingsGoal({ goal: 100, initial: 100, annualRate: 0, months: 5 }).monthly, 0);
});

test("pago de deuda", () => {
  assert.deepEqual(debtPayoff({ balance: 1000, annualRate: 0, payment: 100 }), { months: 10, interest: 0 });
  // Intereses por mes: 10 + 5,10 + 0,151
  const r = debtPayoff({ balance: 1000, annualRate: 12, payment: 500 });
  assert.equal(r.months, 3);
  near(r.interest, 15.251);
  assert.throws(() => debtPayoff({ balance: 1000, annualRate: 12, payment: 10 }), /nunca baja/);
  assert.throws(() => debtPayoff({ balance: NaN, annualRate: 1, payment: 1 }), /válidos/);
});
