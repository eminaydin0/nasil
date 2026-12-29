import { sendSpeak } from '../../server/ai/speak.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).json({ error: 'GET gerekli' });
  }
  return sendSpeak(req, res);
}
