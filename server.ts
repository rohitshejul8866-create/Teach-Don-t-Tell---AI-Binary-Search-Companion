import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { TutorRequestSchema } from './src/lib/tutor/schemas';
import { processTutorTurn, TurnLimitExceededError, InvalidSessionTokenError } from './src/lib/tutor/service';
import { getGeminiProviderStatus } from './src/lib/ai/gemini-client';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post('/api/tutor', async (req, res) => {
    try {
      const parsed = TutorRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Request failed schema validation.', code: 'VALIDATION_ERROR' });
      }

      const result = await processTutorTurn(parsed.data);
      res.setHeader('Cache-Control', 'no-store');
      return res.json(result);
    } catch (error: any) {
      if (error instanceof TurnLimitExceededError || error?.code === 'TURN_LIMIT_EXCEEDED') {
        return res.status(400).json({ error: error.message, code: error.code });
      }
      if (error instanceof InvalidSessionTokenError || error?.code === 'INVALID_SESSION_TOKEN') {
        return res.status(400).json({ error: error.message, code: error.code });
      }
      console.error('Tutor API error:', error);
      return res.status(500).json({ error: 'Unable to evaluate your response right now. Please try again.', code: 'INTERNAL_ERROR' });
    }
  });

  app.get('/api/tutor/status', async (_req, res) => {
    try {
      const status = await getGeminiProviderStatus();
      res.setHeader('Cache-Control', 'no-store');
      return res.json({
        tutorName: 'MINDSTEP Socratic Tutor',
        available: status.available,
        configured: status.configured,
        mode: status.mode,
        model: status.model,
        notice: status.mode === 'gemini'
          ? 'Live Gemini AI tutor ready.'
          : 'Temporary rule-based fallback mode active until GEMINI_API_KEY is configured.',
      });
    } catch (error) {
      console.error('Tutor status error:', error);
      return res.status(500).json({ error: 'Failed to fetch status' });
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  if (fs.existsSync(path.join(distPath, 'index.html'))) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
