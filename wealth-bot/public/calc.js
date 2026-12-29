// Cálculos financieros. Los hace el programa, no la IA, para que sean exactos.
// Convención: tasas anuales en porcentaje, capitalización mensual.

function check(values) {
  for (const v of values) {
    if (!Number.isFinite(v) || v < 0) {
      throw new Error("Escribe números válidos, iguales o mayores que cero.");
    }
  }
}

/** Valor futuro con aporte al final de cada mes. */
export function compoundInterest({ initial, monthly, annualRate, years }) {
  check([initial, monthly, annualRate, years]);
  const r = annualRate / 100 / 12;
  const n = Math.round(years * 12);
  const growth = (1 + r) ** n;
  const total =
    initial * growth + (r === 0 ? monthly * n : monthly * ((growth - 1) / r));
  const contributed = initial + monthly * n;
  return { total, contributed, interest: total - contributed };
}

/** Aporte mensual necesario para llegar a una meta. */
export function savingsGoal({ goal, initial, annualRate, months }) {
  check([goal, initial, annualRate, months]);
  const n = Math.round(months);
  if (n < 1) throw new Error("El plazo debe ser de al menos 1 mes.");
  const r = annualRate / 100 / 12;
  const growth = (1 + r) ** n;
  const missing = goal - initial * growth;
  if (missing <= 0) return { monthly: 0 };
  return { monthly: r === 0 ? missing / n : (missing * r) / (growth - 1) };
}

/** Meses e intereses para pagar una deuda con cuota fija. */
export function debtPayoff({ balance, annualRate, payment }) {
  check([balance, annualRate, payment]);
  const r = annualRate / 100 / 12;
  if (balance === 0) return { months: 0, interest: 0 };
  if (payment <= balance * r) {
    throw new Error(
      "Con esa cuota la deuda nunca baja: no alcanza a cubrir los intereses del mes.",
    );
  }
  let left = balance;
  let months = 0;
  let interest = 0;
  while (left > 0.005) {
    if (months >= 1200) {
      throw new Error("Con esa cuota tardarías más de 100 años. Prueba una mayor.");
    }
    const charge = left * r;
    interest += charge;
    left = left + charge - Math.min(payment, left + charge);
    months += 1;
  }
  return { months, interest };
}
