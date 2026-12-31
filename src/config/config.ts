import dotenv from 'dotenv';
dotenv.config({ quiet: true });

const list = (value: string | undefined, fallback: string[] = []) => {
  const items = (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : fallback;
};

const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoDBURL: process.env.MONGODBURL || '',
  jwtkey: process.env.JWTKEY || '',
  githubPat: process.env.GITHUB_PAT || '',
  geminiAPI: process.env.GEMINI_API_KEY || '',
  // Fastest first, all on the free tier. Each has its own quota.
  // Tried in order: if one is busy, too slow, retired or out of quota, the next is used.
  geminiModels: list(process.env.GEMINI_MODELS, [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
    'gemini-flash-lite-latest',
  ]),
  // Backup on this computer when every Gemini model fails. Off when empty.
  ollamaModel: process.env.OLLAMA_MODEL || '',
  ollamaUrl: (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(
    /\/$/,
    '',
  ),
  // Extra frontend origins, on top of the ones listed in app.ts.
  corsOrigins: list(process.env.CORS_ORIGINS),
};

export default config;
