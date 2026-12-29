// Idiomas de la página. El español de los textos fijos está en index.html;
// aquí va su traducción al inglés, con la misma clave (data-i18n).
export const FIXED_EN = {
  sections: "Sections",
  "tab.chat": "Ask",
  "tab.calc": "Calculate",
  "tab.guide": "Research",
  "intro.title": "Understand your money. Check what you read.",
  "intro.text": "Ask about personal finance and learn how to find the answer yourself.",
  "starter.budget": "How do I make my first budget?",
  "starter.debt": "Which debt should I pay off first?",
  "starter.etf": "What is an ETF and what are its risks?",
  "starter.scam": "I was offered guaranteed profits. How do I look into it?",
  "ask.label": "Your question",
  "ask.send": "Ask",
  "ask.warning": "Don't type passwords or bank details.",
  "ask.reset": "Start over",
  "calc.title": "Calculators",
  "calc.note": "These are estimates with a fixed rate. They leave out taxes, fees and inflation.",
  "calc.run": "Calculate",
  "calc.rate": "Annual rate (%)",
  "compound.title": "Compound interest",
  "compound.initial": "Starting amount",
  "compound.monthly": "Monthly contribution",
  "compound.years": "Years",
  "goal.title": "Savings goal",
  "goal.goal": "Goal",
  "goal.initial": "Already saved",
  "goal.months": "Months",
  "debt.title": "Debt payoff",
  "debt.balance": "Balance",
  "debt.payment": "Monthly payment",
  "search.label": "What do you want to research?",
  "search.run": "Search",
  "search.hint": "It searches the internet and shows you sources to check. Example: inflation in Nigeria.",
  "guide.title": "Research before you decide",
  "guide.intro": "Use these steps with any video, ad or money tip, including this bot's answers.",
  "guide.1t": "Write down the claim",
  "guide.1p": "Turn it into something you can check. “This fund is good” isn't. “It charges 0.2% a year” is.",
  "guide.2t": "Find the original source",
  "guide.2p": "Go to the central bank, the financial regulator or the product's official document.",
  "guide.3t": "Check who is talking",
  "guide.3p": "Look at the author, the date and the country. Ask what they gain if you follow the advice.",
  "guide.4t": "Compare two sources",
  "guide.4p": "They should be independent. If they disagree, find out why.",
  "guide.5t": "Look for the risk",
  "guide.5p": "Note how much you could lose, what the fees are and whether you can withdraw your money.",
  "guide.6t": "Explain it in your own words",
  "guide.6p": "If you can't, it isn't time to decide yet.",
  "guide.stopt": "Stop if you see this",
  "guide.stopp": "Guaranteed profits, pressure to decide today, payment for recruiting people, or a company missing from the regulator's register.",
  footer: "Educational content created with AI. It can contain mistakes and is not financial, tax or legal advice.",
};

export const TEXT = {
  es: {
    title: "Wealth Bot: aprende a investigar tus finanzas",
    thinking: "Pensando…",
    writing: "Escribiendo…",
    searching: "Buscando fuentes…",
    ready: "Respuesta lista.",
    research: (topic) => `Busca en internet y muéstrame fuentes oficiales sobre: ${topic}`,
    sources: "Fuentes para comprobar",
    tooMany: "Hiciste muchas preguntas seguidas. Espera un minuto.",
    failed: "No pude responder. Inténtalo de nuevo.",
    cut: "La respuesta se cortó. Inténtalo de nuevo.",
    offline: "No hay conexión. Revisa tu internet e inténtalo de nuevo.",
    empty: "No recibí respuesta. Inténtalo de nuevo.",
    compound: (total, paid, interest) => `Total: ${total}. Pusiste ${paid} y ganaste ${interest} en intereses.`,
    goal: (monthly) => `Necesitas ahorrar ${monthly} al mes.`,
    goalMet: "Con lo que ya tienes alcanzas la meta sin más aportes.",
    debt: (months, interest) => `Terminas en ${months} ${months === 1 ? "mes" : "meses"} y pagas ${interest} en intereses.`,
    invalid: "Escribe números válidos, iguales o mayores que cero.",
    shortTerm: "El plazo debe ser de al menos 1 mes.",
    neverPaid: "Con esa cuota la deuda nunca baja: no alcanza a cubrir los intereses del mes.",
    tooLong: "Con esa cuota tardarías más de 100 años. Prueba una mayor.",
  },
  en: {
    title: "Wealth Bot: learn to research your finances",
    thinking: "Thinking…",
    writing: "Writing…",
    searching: "Looking for sources…",
    ready: "Answer ready.",
    research: (topic) => `Search the internet and show me official sources about: ${topic}`,
    sources: "Sources to check",
    tooMany: "You asked many questions in a row. Wait a minute.",
    failed: "I couldn't answer. Try again.",
    cut: "The answer was cut off. Try again.",
    offline: "You're offline. Check your internet and try again.",
    empty: "I got no answer. Try again.",
    compound: (total, paid, interest) => `Total: ${total}. You put in ${paid} and earned ${interest} in interest.`,
    goal: (monthly) => `You need to save ${monthly} a month.`,
    goalMet: "What you already have reaches the goal with no more contributions.",
    debt: (months, interest) => `You finish in ${months} ${months === 1 ? "month" : "months"} and pay ${interest} in interest.`,
    invalid: "Enter valid numbers, zero or higher.",
    shortTerm: "The term must be at least 1 month.",
    neverPaid: "With that payment the debt never goes down: it doesn't cover the month's interest.",
    tooLong: "With that payment it would take over 100 years. Try a higher one.",
  },
};

const LOCALE = { es: "es-419", en: "en-US" };
const KEY = "wealth-bot-lang";

function initialLang() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved in TEXT) return saved;
  } catch {
    // Sin almacenamiento disponible: usa el idioma del navegador.
  }
  return navigator.language?.toLowerCase().startsWith("en") ? "en" : "es";
}

let lang = "es";
export const getLang = () => lang;
export const t = (key) => TEXT[lang][key];
export const money = (n) =>
  n.toLocaleString(LOCALE[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Conecta el interruptor y avisa con onChange cada vez que cambia el idioma. */
export function setupLanguage(toggle, onChange) {
  const fixed = [...document.querySelectorAll("[data-i18n]")].map((node) => ({
    node,
    es: node.textContent,
    en: FIXED_EN[node.dataset.i18n],
  }));
  const nav = document.querySelector("nav");
  const navEs = nav.getAttribute("aria-label");

  const apply = (next) => {
    lang = next;
    document.documentElement.lang = lang;
    document.title = t("title");
    for (const item of fixed) item.node.textContent = item[lang];
    nav.setAttribute("aria-label", lang === "en" ? FIXED_EN.sections : navEs);
    toggle.setAttribute("aria-checked", String(lang === "en"));
    onChange();
  };
  toggle.addEventListener("click", () => {
    apply(lang === "es" ? "en" : "es");
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // No se puede guardar la preferencia; el cambio vale para esta visita.
    }
  });
  apply(initialLang());
}
