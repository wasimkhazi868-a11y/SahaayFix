import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Pinecone } from '@pinecone-database/pinecone';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_QUESTION_CHARS = 500;
const MAX_HISTORY_MESSAGES = 6;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;

const ASSISTANT_NAME = 'sahaayfix';

let pineconeClient = null;
function getPineconeClient() {
  const apiKey = process.env.PINECONE_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey });
  }
  return pineconeClient;
}

// Per-client sliding-window rate limiter (10 requests per minute).
const requestBuckets = new Map();

function checkRateLimit(clientKey) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (requestBuckets.get(clientKey) || []).filter((ts) => ts > cutoff);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    requestBuckets.set(clientKey, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  requestBuckets.set(clientKey, recent);

  if (requestBuckets.size > 5000) {
    for (const [key, timestamps] of requestBuckets.entries()) {
      const alive = timestamps.filter((ts) => ts > cutoff);
      if (alive.length === 0) requestBuckets.delete(key);
      else requestBuckets.set(key, alive);
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

function getClientKey(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function sanitizeMessages(rawMessages) {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { error: 'Please send at least one message.' };
  }

  const normalized = [];
  for (const entry of rawMessages) {
    if (!entry || typeof entry !== 'object') continue;
    const role = entry.role;
    const content = typeof entry.content === 'string' ? entry.content.trim() : '';
    if ((role !== 'user' && role !== 'assistant') || !content) continue;
    normalized.push({ role, content });
  }

  const lastSix = normalized.slice(-MAX_HISTORY_MESSAGES);
  if (lastSix.length === 0) {
    return { error: 'Please enter a valid question.' };
  }

  const latest = lastSix[lastSix.length - 1];
  if (latest.role !== 'user') {
    return { error: 'The latest message must be from the user.' };
  }

  if (latest.content.length > MAX_QUESTION_CHARS) {
    return { error: `Questions must be ${MAX_QUESTION_CHARS} characters or fewer.` };
  }

  const clamped = lastSix.map((msg) => ({
    role: msg.role,
    content: msg.content.slice(0, MAX_QUESTION_CHARS),
  }));

  return { messages: clamped };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/chat', async (req, res) => {
    const clientKey = getClientKey(req);
    const rate = checkRateLimit(clientKey);
    if (!rate.allowed) {
      res.set('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        error: `Too many questions. Please wait ${rate.retryAfterSec} seconds and try again.`,
      });
    }

    const parsed = sanitizeMessages(req.body?.messages);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const pc = getPineconeClient();
    if (!pc) {
      return res.status(503).json({
        error: 'Chatbot is not configured yet. Please set PINECONE_API_KEY on the server.',
      });
    }

    try {
      const assistant = pc.assistant({ name: ASSISTANT_NAME });
      const response = await assistant.chat({ messages: parsed.messages });
      const reply = response?.message?.content;

      if (typeof reply !== 'string' || !reply.trim()) {
        return res.status(502).json({
          error: 'The assistant returned an empty response. Please try again.',
        });
      }

      return res.status(200).json({ reply });
    } catch (err) {
      const status = Number(err?.status) || Number(err?.cause?.status) || 500;
      console.error('Pinecone assistant chat error:', err instanceof Error ? err.message : err);
      if (status === 401 || status === 403) {
        return res.status(502).json({
          error: 'Chatbot authentication failed. Please check PINECONE_API_KEY on the server.',
        });
      }
      if (status === 404) {
        return res.status(502).json({
          error: `Assistant "${ASSISTANT_NAME}" was not found in your Pinecone project.`,
        });
      }
      return res.status(502).json({
        error: 'Unable to reach the support assistant right now. Please try again shortly.',
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml) && indexHtml.startsWith(distDir + path.sep)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`SahaayFix server listening on http://${HOST}:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
