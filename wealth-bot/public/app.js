import { compoundInterest, debtPayoff, savingsGoal } from "./calc.js";

const $ = (s) => document.querySelector(s);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

// ---- Secciones
const tabs = [...document.querySelectorAll("nav button")];
for (const button of tabs) {
  button.addEventListener("click", () => {
    for (const b of tabs) {
      if (b === button) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
      $(`#${b.dataset.view}`).hidden = b !== button;
    }
    window.scrollTo(0, 0);
  });
}

// ---- Texto: crea nodos, nunca HTML, para que nada del modelo se ejecute.
function inline(parent, text) {
  text.split(/\*\*(.+?)\*\*/g).forEach((part, i) => {
    if (part) parent.append(i % 2 ? el("strong", "", part) : part);
  });
}
function render(target, text) {
  target.replaceChildren();
  let list = null;
  for (const line of text.split("\n")) {
    const item = line.match(/^\s*[-*•]\s+(.*)/);
    if (item) {
      if (!list) target.append((list = el("ul")));
      const li = el("li");
      inline(li, item[1]);
      list.append(li);
    } else if (line.trim()) {
      list = null;
      const p = el("p");
      inline(p, line.replace(/^#+\s*/, ""));
      target.append(p);
    }
  }
}

// ---- Chat (la conversación vive solo en esta pestaña)
const MAX_HISTORY = 18;
let history = [];
let pending = null;

function addSource(box, url, title) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (!["https:", "http:"].includes(parsed.protocol)) return;
  let list = box.querySelector("ol");
  if (!list) {
    const wrap = el("div", "sources");
    list = el("ol");
    wrap.append(el("strong", "", "Fuentes para comprobar"), list);
    box.append(wrap);
  }
  if ([...list.querySelectorAll("a")].some((a) => a.href === parsed.href)) return;
  const link = el("a", "", title);
  link.href = parsed.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  const li = el("li");
  li.append(link, ` (${parsed.hostname})`);
  list.append(li);
}

async function readEvents(body, onEvent) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) if (line) onEvent(JSON.parse(line));
  }
}

async function ask(question) {
  if (pending) return;
  const abort = new AbortController();
  pending = abort;
  const button = $("#ask button[type=submit]");
  button.disabled = true;
  $("#intro").hidden = true;
  $("#reset").hidden = false;
  $("#question").value = "";
  $("#status").textContent = "Pensando…";

  const mine = el("div", "msg user", question);
  const box = el("div", "msg bot");
  const answer = el("div");
  box.append(answer);
  $("#log").append(mine);
  mine.scrollIntoView({ block: "start" });

  const messages = [...history, { role: "user", content: question }];
  let text = "";
  let failed = "";
  let finished = false;
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages }),
      signal: abort.signal,
    });
    if (res.status === 429) throw new Error("Hiciste muchas preguntas seguidas. Espera un minuto.");
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({}));
      throw new Error(error || "No pude responder. Inténtalo de nuevo.");
    }
    $("#log").append(box);
    await readEvents(res.body, (e) => {
      if (e.type === "text") {
        text += e.text;
        render(answer, text);
        $("#status").textContent = "Escribiendo…";
      } else if (e.type === "searching") {
        $("#status").textContent = "Buscando fuentes…";
        if (text) text += "\n";
      } else if (e.type === "source") addSource(box, e.url, e.title);
      else if (e.type === "notice") box.append(el("p", "notice", e.text));
      else if (e.type === "error") failed = e.text;
      else if (e.type === "done") finished = true;
    });
    if (!finished && !failed) failed = "La respuesta se cortó. Inténtalo de nuevo.";
  } catch (error) {
    failed = error instanceof TypeError
      ? "No hay conexión. Revisa tu internet e inténtalo de nuevo."
      : error.message;
  }
  if (abort.signal.aborted) return;

  if (failed || !text.trim()) {
    if (!box.isConnected) $("#log").append(box);
    box.append(el("p", "error", failed || "No recibí respuesta. Inténtalo de nuevo."));
    if (!$("#question").value) $("#question").value = question;
  } else {
    history = [...messages, { role: "assistant", content: text.slice(0, 12000) }].slice(-MAX_HISTORY);
  }
  $("#status").textContent = failed ? "" : "Respuesta lista.";
  button.disabled = false;
  pending = null;
}

$("#ask").addEventListener("submit", (e) => {
  e.preventDefault();
  const question = $("#question").value.trim();
  if (question) ask(question);
});
$("#question").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("#ask").requestSubmit();
  }
});
for (const b of document.querySelectorAll(".starters button")) {
  b.addEventListener("click", () => ask(b.textContent));
}
$("#reset").addEventListener("click", () => {
  pending?.abort();
  pending = null;
  history = [];
  $("#log").replaceChildren();
  $("#status").textContent = "";
  $("#ask button[type=submit]").disabled = false;
  $("#intro").hidden = false;
  $("#reset").hidden = true;
  $("#question").value = "";
  $("#question").focus();
});

// ---- Calculadoras
const money = (n) => n.toLocaleString("es-419", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const calculators = {
  compound: (v) => {
    const r = compoundInterest(v);
    return `Total: ${money(r.total)}. Pusiste ${money(r.contributed)} y ganaste ${money(r.interest)} en intereses.`;
  },
  goal: (v) => {
    const r = savingsGoal(v);
    return r.monthly
      ? `Necesitas ahorrar ${money(r.monthly)} al mes.`
      : "Con lo que ya tienes alcanzas la meta sin más aportes.";
  },
  debt: (v) => {
    const r = debtPayoff(v);
    return `Terminas en ${r.months} ${r.months === 1 ? "mes" : "meses"} y pagas ${money(r.interest)} en intereses.`;
  },
};
for (const form of document.querySelectorAll("[data-calc]")) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = form.querySelector("output");
    const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)]));
    try {
      out.className = "";
      out.textContent = calculators[form.dataset.calc](values);
    } catch (error) {
      out.className = "error";
      out.textContent = error.message;
    }
  });
}
