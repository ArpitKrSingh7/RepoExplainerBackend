// Backup AI on this computer, for when every Gemini model fails.
import type { Content, GenerateContentConfig } from '@google/genai';
import config from '../config/config.js';

const CONTEXT_TOKENS = 8192; // what a 7B model can hold in 6 GB of video memory
const MAX_PROMPT_CHARS = 18_000; // leaves room for the rules and the answer
const MAX_HISTORY_CHARS = 1500;

export const hasBackup = () => Boolean(config.ollamaModel);

/** Shortens the files evenly, and never touches the question at the end. */
export const fitPrompt = (text: string, limit = MAX_PROMPT_CHARS) => {
  if (text.length <= limit) return text;
  const cut = Math.max(
    text.lastIndexOf('\n\nQuestion: '),
    text.lastIndexOf('\n\nQUESTION:\n'),
  );
  const question = cut < 0 ? '' : text.slice(cut);
  const parts = (cut < 0 ? text : text.slice(0, cut)).split(/(?=^--- FILE: )/m);

  // Short files leave their unused share to the longer ones.
  let room = limit - question.length;
  let left = parts.length;
  const shares = new Map<number, number>();
  for (const [index, part] of [...parts.entries()].sort(
    ([, a], [, b]) => a.length - b.length,
  )) {
    const share = Math.min(part.length, Math.max(0, Math.floor(room / left)));
    shares.set(index, share);
    room -= share;
    left -= 1;
  }
  return (
    parts
      .map((part, index) =>
        shares.get(index)! < part.length
          ? `${part.slice(0, Math.max(0, shares.get(index)! - 20))}\n[shortened]\n`
          : part,
      )
      .join('') + question
  );
};

/** Gemini writes schema types in capitals, JSON schema in lower case. */
const toJsonSchema = (schema: unknown): unknown => {
  if (Array.isArray(schema)) return schema.map(toJsonSchema);
  if (typeof schema !== 'object' || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [
      key,
      key === 'type' && typeof value === 'string'
        ? value.toLowerCase()
        : toJsonSchema(value),
    ]),
  );
};

const textOf = (content: Content) =>
  content.parts?.map((part) => part.text ?? '').join('') ?? '';

/** Takes the same request as Gemini and yields the answer piece by piece. */
export async function* askBackup(
  contents: Content[],
  options: GenerateContentConfig,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const timeout = AbortSignal.timeout(120_000);
  const history = contents.slice(0, -1).slice(-2);

  const response = await fetch(`${config.ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    body: JSON.stringify({
      model: config.ollamaModel,
      stream: true,
      keep_alive: '30m',
      format: options.responseSchema
        ? toJsonSchema(options.responseSchema)
        : undefined,
      options: { num_ctx: CONTEXT_TOKENS, temperature: 0.2 },
      messages: [
        { role: 'system', content: String(options.systemInstruction ?? '') },
        ...history.map((content) => ({
          role: content.role === 'model' ? 'assistant' : 'user',
          content: textOf(content).slice(0, MAX_HISTORY_CHARS),
        })),
        { role: 'user', content: fitPrompt(textOf(contents.at(-1)!)) },
      ],
    }),
  });
  if (!response.ok || !response.body)
    throw new Error(`Ollama answered ${response.status}`);

  let buffer = '';
  const decoder = new TextDecoder();
  for await (const bytes of response.body) {
    const lines = (buffer + decoder.decode(bytes, { stream: true })).split(
      '\n',
    );
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.error) throw new Error(event.error);
      if (event.message?.content) yield event.message.content as string;
    }
  }
}
