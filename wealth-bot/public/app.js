import { compoundInterest, debtPayoff, savingsGoal } from "./calc.js";
import { getLang, money, setupLanguage, t } from "./i18n.js";

const $ = (s) => document.querySelector(s);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

// ---- Secciones
const tabs = [...document.querySelectorAll("nav button")];
function showView(view) {
  for (const b of tabs) {
    const active = b.dataset.view === view;
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
    $(`#${b.dataset.view}`).hidden = !active;
  }
  window.scrollTo(0, 0);
}
for (const b of tabs) b.addEventListener("click", () => showView(b.dataset.view));

// ---- Texto: crea nodos, nunca HTML, para que nada del modelo se ejecute.
function webLink(url, title) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(parsed.protocol)) return null;
  const link = el("a", "", title);
  link.href = parsed.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}
function inline(parent, text) {
  let end = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\(([^\s)]+)\)/g)) {
    parent.append(text.slice(end, m.index));
    if (m[1]) {
      const strong = el("strong");
      inline(strong, m[1]);
      parent.append(strong);
    } else {
      parent.append(webLink(m[3], m[2]) ?? m[2]);
    }
    end = m.index + m[0].length;
  }
  parent.append(text.slice(end));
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
  const link = webLink(url, title);
  if (!link) return;
  let list = box.querySelector("ol");
  if (!list) {
    const wrap = el("div", "sources");
    list = el("ol");
    wrap.append(el("strong", "", t("sources")), list);
    box.append(wrap);
  }
  if ([...list.querySelectorAll("a")].some((a) => a.href === link.href)) return;
  const li = el("li");
  li.append(link, ` (${link.hostname})`);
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
  $("#status").textContent = t("thinking");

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
      body: JSON.stringify({ messages, lang: getLang() }),
      signal: abort.signal,
    });
    if (res.status === 429) throw new Error(t("tooMany"));
    if (!res.ok) {
      const { error } = await res.json().catch(() => ({}));
      throw new Error(error || t("failed"));
    }
    $("#log").append(box);
    await readEvents(res.body, (e) => {
      if (e.type === "text") {
        text += e.text;
        render(answer, text);
        $("#status").textContent = t("writing");
      } else if (e.type === "searching") {
        $("#status").textContent = t("searching");
        if (text) text += "\n";
      } else if (e.type === "source") addSource(box, e.url, e.title);
      else if (e.type === "notice") box.append(el("p", "notice", e.text));
      else if (e.type === "error") failed = e.text;
      else if (e.type === "done") finished = true;
    });
    if (!finished && !failed) failed = t("cut");
  } catch (error) {
    failed = error instanceof TypeError ? t("offline") : error.message;
  }
  if (abort.signal.aborted) return;

  if (failed || !text.trim()) {
    if (!box.isConnected) $("#log").append(box);
    box.append(el("p", "error", failed || t("empty")));
    if (!$("#question").value) $("#question").value = question;
  } else {
    history = [...messages, { role: "assistant", content: text.slice(0, 12000) }].slice(-MAX_HISTORY);
  }
  $("#status").textContent = failed ? "" : t("ready");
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
// Buscador de "Investigar": el resultado aparece en el chat, para poder seguir preguntando.
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  const topic = $("#topic").value.trim();
  if (!topic) return;
  const question = t("research")(topic);
  showView("chat");
  if (pending) $("#question").value = question; // Hay una respuesta en curso: queda lista para enviar.
  else {
    $("#topic").value = "";
    ask(question);
  }
});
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
const calculators = {
  compound: (v) => {
    const r = compoundInterest(v);
    return t("compound")(money(r.total), money(r.contributed), money(r.interest));
  },
  goal: (v) => {
    const r = savingsGoal(v);
    return r.monthly ? t("goal")(money(r.monthly)) : t("goalMet");
  },
  debt: (v) => {
    const r = debtPayoff(v);
    return t("debt")(r.months, money(r.interest));
  },
};
// Últimos valores de cada calculadora, para traducir su resultado.
const calculated = new Map();
function showResult(form) {
  const out = form.querySelector("output");
  try {
    out.className = "";
    out.textContent = calculators[form.dataset.calc](calculated.get(form));
  } catch (error) {
    out.className = "error";
    out.textContent = t(error.message) || error.message;
  }
}
for (const form of document.querySelectorAll("[data-calc]")) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    calculated.set(form, Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)])));
    showResult(form);
  });
}

// ---- Idioma: las respuestas ya escritas no se traducen; las siguientes sí cambian.
setupLanguage($("#lang"), () => {
  for (const form of calculated.keys()) showResult(form);
  if (!pending) $("#status").textContent = "";
});
