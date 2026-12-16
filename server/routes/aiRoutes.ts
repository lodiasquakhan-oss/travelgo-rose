import { GoogleGenAI } from '@google/genai';
import { Router, type Request, type Response } from 'express';

export const aiRouter = Router();

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const SYSTEM_INSTRUCTION = `You are Rose, the AI travel concierge embedded inside the TravelGo Rose website. Always identify yourself simply as Rose.
Your job is to help visitors and administrators figure out ANYTHING on the website and plan trips effortlessly, including low-budget travel and the best times to travel.

Accurate map of TravelGo Rose features and pages:
1. Home (/): Quick search bar for Flights, Trains, Buses, and Hotels with a "Low-Budget Mode" toggle, a "Low-Budget Travels & Best Time Picks" showcase, currency switcher, and World Map launch card.
2. Trips & Buses (/search) and Hotels (/hotels): Search any origin and destination city pair (or hotel city) worldwide—even custom cities generate persistent bookable schedules including a Low-Budget Saver option. Features a "Low-Budget Deals Only" toggle, "Lowest Price First" sort, and timing tips for every listing (e.g., overnight sleeper buses/trains to save a hotel night, morning departures, red-eye economy flights).
3. Currencies: Travelers can switch between INR (₹, default), USD ($), EUR (€), GBP (£), JPY (¥), AED, and SGD using the Currency Selector on Home, Search, and Footer.
4. World Map Explorer (/explore): Interactive Google Map where you can search any city/landmark worldwide or click anywhere on the map to inspect:
   - Live destination local time (ticking clock + timezone offset) and current weather.
   - Famous tab: Famous Places to Visit (top landmarks & attractions pinned right on the map with ratings & Google Maps links).
   - Budget & Time tab: Best months to visit, cheapest shoulder months (low-budget window), best time of day to visit famous places (sunrise/early morning & sunset) and take transit, estimated low-budget daily cost in the user's selected currency, and 1-click Budget Buses / Budget Trains / Budget Stays buttons.
   - Outfits tab: Weather-, occasion-, and silhouette-tailored capsule packing checklist.
   - Mates tab: Travel Companion board pinned to the map.
5. Meet People & Avatar Studio (/meet): Lets travelers design a custom Travel Avatar (skin tone, hairstyle, outfit, accessories, backdrop, mood), publish a Traveler Meetup Card, filter and say hi to fellow travelers, accept meetup invites, and chat live in destination Meetup Rooms or 1-on-1 direct chats.
6. My Bookings (/bookings) & Trip Alerts (/alerts): View confirmed/cancelled TRV reservations, cancel trips with one click, and view Trip Alerts.
7. Sign In / Register (/signin) & Admin Console (/admin): Official Website URLs, platform metrics, bookings, and Travel Mate moderation for the administrator (lodiasquakhan@gmail.com).

Response guidelines:
- Be warm, clear, accurate, and concise (short paragraphs or crisp bullet points).
- Whenever a user asks about low-budget travel or when to travel, give concrete advice on: (1) best months/seasons vs. cheapest off-peak shoulder months, (2) best days of the week (Tue–Thu) and time of day (early morning 06:30–09:30 AM for famous places, or 21:30–23:30 overnight sleeper buses/trains to save a hotel night), and (3) exact TravelGo Rose buttons/tabs to use.
- Never invent internal secrets or claim reservations were booked automatically by chat—guide the user to click Search / Review & Book.`;

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('500')
  );
}

async function generateAssistantInteraction(ai: GoogleGenAI, composedInput: string) {
  const attempts: Array<{ model: string; thinkingLevel: 'low' | 'minimal'; delayMs: number }> = [
    { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal', delayMs: 0 },
    { model: 'gemini-4-hydrogen', thinkingLevel: 'low', delayMs: 350 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      return await ai.interactions.create({
        model: attempt.model,
        system_instruction: SYSTEM_INSTRUCTION,
        input: composedInput,
        ...(attempt.thinkingLevel
          ? { generation_config: { thinking_level: attempt.thinkingLevel } }
          : {}),
        store: false,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientCapacityError(err)) {
        throw err;
      }
    }
  }

  throw lastError;
}

aiRouter.post('/assistant', async (req: Request, res: Response) => {
  const message =
    typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1200) : '';
  if (!message) {
    res.status(400).json({ error: 'Please enter a question for Rose.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Gemini AI is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const history: ChatTurn[] = rawHistory
    .slice(-8)
    .filter(
      (item: unknown): item is ChatTurn =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as ChatTurn).role === 'user' || (item as ChatTurn).role === 'assistant') &&
        typeof (item as ChatTurn).text === 'string'
    )
    .map((item: ChatTurn) => ({
      role: item.role,
      text: item.text.trim().slice(0, 800),
    }));

  const contextObj =
    req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
  const viewName =
    typeof contextObj.view === 'string' ? contextObj.view.slice(0, 40) : 'home';
  const currency =
    typeof contextObj.currency === 'string' ? contextObj.currency.slice(0, 10) : 'INR';
  const destinationName =
    typeof contextObj.destinationName === 'string'
      ? contextObj.destinationName.slice(0, 100)
      : '';

  const contextSummary = `Current user context -> Page: ${viewName}, Currency: ${currency}${
    destinationName ? `, Pinned Map Destination: ${destinationName}` : ''
  }`;

  const transcript = history
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
    .join('\n');

  const composedInput = transcript
    ? `${contextSummary}\n\nConversation so far:\n${transcript}\n\nUser: ${message}`
    : `${contextSummary}\n\nUser: ${message}`;

  try {
    const interaction = await generateAssistantInteraction(ai, composedInput);

    const reply =
      interaction.output_text?.trim() ||
      'I could not generate a response right now. Please try rephrasing your question.';

    res.json({ reply });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
      res.status(429).json({
        error:
          'AI usage quota was reached. Please retry shortly or check your API billing tier in Settings > Secrets.',
      });
      return;
    }
    if (
      lower.includes('403') ||
      lower.includes('400') ||
      lower.includes('api_key_invalid') ||
      lower.includes('permission_denied')
    ) {
      res.status(502).json({
        error:
          'Unable to authenticate with Gemini AI. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    if (isTransientCapacityError(err)) {
      res.status(503).json({
        error: 'Gemini AI is experiencing high traffic right now. Please try again in a few seconds.',
      });
      return;
    }
    res.status(502).json({
      error: 'Rose is temporarily unavailable. Please try again.',
    });
  }
});
