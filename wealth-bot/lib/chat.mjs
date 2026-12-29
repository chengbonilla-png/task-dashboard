import { MESSAGES } from "./messages.mjs";
import { systemPrompt } from "./prompt.mjs";

export const LIMITS = { messages: 20, user: 2000, assistant: 12000, body: 150000 };
const MAX_RESUMES = 2;

// Versión básica de la búsqueda: responde más rápido, y Netlify corta a los 60 s.
const SEARCH = { type: "web_search_20250305", name: "web_search", max_uses: 3 };

/** Devuelve los mensajes limpios, o lanza un Error con una clave de MESSAGES. */
export function parseMessages(body) {
  const list = body?.messages;
  if (!Array.isArray(list) || list.length === 0) throw new Error("noQuestion");
  if (list.length > LIMITS.messages) throw new Error("longChat");
  if (list.length % 2 === 0) throw new Error("noQuestion");
  return list.map((m, i) => {
    const role = i % 2 === 0 ? "user" : "assistant";
    if (m?.role !== role || typeof m.content !== "string" || !m.content.trim()) {
      throw new Error("badFormat");
    }
    if (m.content.length > LIMITS[role]) throw new Error("longMessage");
    return { role, content: m.content };
  });
}

/** Genera eventos: text, source, searching, notice, error y done. */
export async function* answer({ client, messages, model, lang, signal }) {
  const say = MESSAGES[lang];
  const history = [...messages];
  let tools = [SEARCH];
  let produced = false;
  let resumes = 0;

  while (true) {
    let final;
    try {
      const stream = client.messages.stream(
        {
          model,
          max_tokens: 6000,
          output_config: { effort: "low" },
          system: systemPrompt(lang),
          cache_control: { type: "ephemeral" },
          messages: history,
          ...(tools ? { tools } : {}),
        },
        { signal },
      );
      for await (const event of stream) {
        if (event.type === "content_block_start" && event.content_block.type === "server_tool_use") {
          produced = true;
          yield { type: "searching" };
        } else if (event.type === "content_block_delta") {
          const { delta } = event;
          if (delta.type === "text_delta") {
            produced = true;
            yield { type: "text", text: delta.text };
          } else if (delta.type === "citations_delta" && delta.citation?.url) {
            const { url, title } = delta.citation;
            yield { type: "source", url, title: title || url };
          }
        }
      }
      final = await stream.finalMessage();
    } catch (error) {
      // Si la pasarela rechaza la búsqueda web, responde sin ella y lo avisa.
      if (error?.status === 400 && tools && !produced) {
        console.warn("Petición con búsqueda web rechazada:", error.message);
        tools = null;
        yield { type: "notice", text: say.noSearch };
        continue;
      }
      throw error;
    }

    if (final.stop_reason === "pause_turn" && resumes < MAX_RESUMES) {
      resumes += 1;
      history.push({ role: "assistant", content: final.content });
      continue;
    }
    if (final.stop_reason === "refusal") {
      yield { type: "error", text: say.refused };
    } else if (final.stop_reason === "max_tokens" || final.stop_reason === "pause_turn") {
      yield { type: "notice", text: say.incomplete };
    }
    yield { type: "done" };
    return;
  }
}

function errorKey(error, timedOut) {
  if (timedOut) return "timeout";
  if (error?.status === 429 || error?.status === 529) return "busy";
  return "failed";
}

export function createHandler({ createClient, getModel, timeoutMs = 54000 }) {
  return async (req) => {
    let lang = "es";
    let messages;
    try {
      const raw = await req.text();
      if (raw.length > LIMITS.body) throw new Error("longChat");
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        throw new Error("badFormat");
      }
      if (body?.lang === "en") lang = "en";
      messages = parseMessages(body);
    } catch (error) {
      const say = MESSAGES[lang];
      return Response.json({ error: say[error.message] ?? say.failed }, { status: 400 });
    }

    const abort = new AbortController();
    let timedOut = false;
    let closed = false;
    const timer = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, timeoutMs);
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const send = (event) => {
          if (!closed) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };
        try {
          const events = answer({ client: createClient(), messages, model: getModel(), lang, signal: abort.signal });
          for await (const event of events) send(event);
        } catch (error) {
          if (!closed) console.error("Error del chat:", error?.status ?? "", error?.message);
          send({ type: "error", text: MESSAGES[lang][errorKey(error, timedOut)] });
        } finally {
          clearTimeout(timer);
          if (!closed) controller.close();
        }
      },
      cancel() {
        // La persona cerró la página: deja de gastar créditos.
        closed = true;
        clearTimeout(timer);
        abort.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  };
}
