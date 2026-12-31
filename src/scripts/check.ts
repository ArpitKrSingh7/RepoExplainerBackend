// `npm run check`: verifies every key in .env before a demo or a deploy.
import mongoose from 'mongoose';
import { GoogleGenAI } from '@google/genai';
import config from '../config/config.js';
import { askBackup, hasBackup } from '../services/ollama.service.js';

let failed = false;
const check = async (
  name: string,
  hint: string,
  run: () => Promise<string>,
) => {
  try {
    console.log(`OK    ${name}: ${await run()}`);
  } catch (error: any) {
    failed = true;
    const reason = String(error?.message ?? error)
      .replace(/mongodb(\+srv)?:\/\/\S+/g, '<uri>')
      .slice(0, 160);
    console.log(`FAIL  ${name}: ${reason}\n      ${hint}`);
  }
};

await check('JWTKEY', 'Set it to any long random text.', async () => {
  if (!config.jwtkey) throw new Error('missing');
  return 'set';
});

await check('MONGODBURL', 'Check the URL and the IP allowlist.', async () => {
  await mongoose.connect(config.mongoDBURL, { serverSelectionTimeoutMS: 8000 });
  return 'connected';
});

await check(
  'GITHUB_PAT',
  'Create one at https://github.com/settings/personal-access-tokens/new',
  async () => {
    if (!config.githubPat) throw new Error('missing (limit: 60 requests/hour)');
    const response = await fetch('https://api.github.com/rate_limit', {
      headers: { authorization: `Bearer ${config.githubPat}` },
    });
    if (!response.ok) throw new Error(`rejected (${response.status})`);
    const { rate } = (await response.json()) as any;
    return `${rate.remaining}/${rate.limit} requests left`;
  },
);

const ai = new GoogleGenAI({ apiKey: config.geminiAPI || 'missing' });
await Promise.all(
  config.geminiModels.map((model) =>
    check(
      `GEMINI_API_KEY with ${model}`,
      'If it was rejected, create one at https://aistudio.google.com/apikey. If it timed out, try again.',
      async () => {
        const started = Date.now();
        const response = await ai.models.generateContent({
          model,
          contents: 'Reply with the word ready.',
          config: { httpOptions: { timeout: 30_000 } },
        });
        const seconds = ((Date.now() - started) / 1000).toFixed(1);
        return `answered "${response.text?.trim()}" in ${seconds}s`;
      },
    ),
  ),
);

if (hasBackup())
  await check(
    `Backup model ${config.ollamaModel}`,
    `Start Ollama, then run: ollama pull ${config.ollamaModel}`,
    async () => {
      const started = Date.now();
      let text = '';
      const question = 'Reply with the word ready.';
      for await (const piece of askBackup(
        [{ role: 'user', parts: [{ text: question }] }],
        {},
      ))
        text += piece;
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      return `answered "${text.trim()}" in ${seconds}s`;
    },
  );

process.exit(failed ? 1 : 0);
