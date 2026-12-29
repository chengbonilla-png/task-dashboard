import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHandler, parseMessages } from "../lib/chat.mjs";
import { MESSAGES } from "../lib/messages.mjs";
import { FIXED_EN, TEXT } from "../public/i18n.js";
import { systemPrompt } from "../lib/prompt.mjs";

const text = (t) => ({ type: "content_block_delta", delta: { type: "text_delta", text: t } });
const cite = {
  type: "content_block_delta",
  delta: { type: "citations_delta", citation: { url: "https://example.org/", title: "Ej" } },
};
const search = { type: "content_block_start", content_block: { type: "server_tool_use" } };
const apiError = (message, status) => Object.assign(new Error(message), { status });
const user = (content) => ({ role: "user", content });

// Cliente de IA simulado: cada elemento de `turns` es una respuesta.
function fake(turns) {
  const calls = [];
  const stream = (params, { signal }) => {
    calls.push(structuredClone(params));
    const turn = turns[calls.length - 1];
    return {
      async *[Symbol.asyncIterator]() {
        if (turn.error) throw turn.error;
        yield* turn.events ?? [];
        if (turn.hang) {
          await new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("abort"))));
        }
      },
      finalMessage: async () => ({ stop_reason: turn.stop ?? "end_turn", content: turn.content ?? [] }),
    };
  };
  return { calls, messages: { stream } };
}

function request(client, body, opts = {}) {
  const handler = createHandler({ createClient: () => client, getModel: () => "m", ...opts });
  return handler(new Request("http://x/api/chat", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}
async function run(client, opts) {
  const res = await request(client, { messages: [user("hola")] }, opts);
  return (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
}
const types = (events) => events.map((e) => e.type);

test("transmite búsqueda, texto y fuentes", async () => {
  const events = await run(fake([{ events: [search, text("Hola"), cite] }]));
  assert.deepEqual(types(events), ["searching", "text", "source", "done"]);
});

test("si rechazan la búsqueda, responde sin ella y avisa", async () => {
  const client = fake([{ error: apiError("tool", 400) }, { events: [text("ok")] }]);
  assert.deepEqual(types(await run(client)), ["notice", "text", "done"]);
  assert.equal(client.calls[1].tools, undefined);
});

test("reanuda una respuesta en pausa", async () => {
  const content = [{ type: "text", text: "a" }];
  const client = fake([{ stop: "pause_turn", content, events: [text("a")] }, { events: [text("b")] }]);
  assert.deepEqual(types(await run(client)), ["text", "text", "done"]);
  assert.deepEqual(client.calls[1].messages.at(-1), { role: "assistant", content });
});

test("no revela errores internos", async () => {
  const [event] = await run(fake([{ error: apiError("clave secreta", 401) }]));
  assert.equal(event.type, "error");
  assert.doesNotMatch(event.text, /secreta/);
});

test("avisa si se agota el tiempo", async () => {
  const events = await run(fake([{ events: [text("a")], hang: true }]), { timeoutMs: 20 });
  assert.match(events.at(-1).text, /tardó/);
});

test("rechaza entradas no válidas", async () => {
  const bad = [
    "{",
    "null",
    { messages: [] },
    { messages: [{ role: "system", content: "x" }] },
    { messages: [user("x".repeat(2001))] },
    { messages: [user("a"), { role: "assistant", content: "b" }] },
  ];
  for (const body of bad) assert.equal((await request(fake([]), body)).status, 400);
  assert.throws(() => parseMessages({ messages: Array(21).fill(user("a")) }), /longChat/);
});

test("incluye el material del curso", () => {
  assert.match(systemPrompt("es", "Clase 1"), /<material>\nClase 1/);
  assert.doesNotMatch(systemPrompt("es", ""), /<material>/);
});

test("responde y avisa en el idioma elegido", async () => {
  const client = fake([{ stop: "max_tokens", events: [text("ok")] }]);
  const res = await request(client, { lang: "en", messages: [user("hi")] });
  assert.match(await res.text(), /The answer is incomplete/);
  assert.match(client.calls[0].system, /responde en inglés/);
  const bad = await request(fake([]), { lang: "en", messages: [] });
  assert.equal((await bad.json()).error, "Your question is missing.");
});

test("cada texto existe en los dos idiomas", () => {
  assert.deepEqual(Object.keys(MESSAGES.en), Object.keys(MESSAGES.es));
  assert.deepEqual(Object.keys(TEXT.en), Object.keys(TEXT.es));
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const used = new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]));
  used.add("sections"); // Etiqueta accesible del menú.
  assert.deepEqual([...used].sort(), Object.keys(FIXED_EN).sort());
});

test("adapta el público según el idioma", () => {
  assert.match(systemPrompt("es"), /Centroamérica o Suramérica/);
  assert.match(systemPrompt("en"), /países de África/);
  assert.doesNotMatch(systemPrompt("en"), /Centroamérica o Suramérica/);
});
