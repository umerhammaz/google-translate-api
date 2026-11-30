import { translate } from '@vitalets/google-translate-api';

const STATUS = {
  OK: 200,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
};

const DEFAULT_FROM = 'auto';
const DEFAULT_TO = 'en';
const MAX_TEXT_LENGTH = 5000;
const RATE_LIMIT_ERROR = 'TooManyRequestsError';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, status = STATUS.OK) {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

async function handleTranslate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return json({ error: 'Invalid request payload' }, STATUS.BAD_REQUEST);
  }

  const { text, from = DEFAULT_FROM, to = DEFAULT_TO } = input;

  if (typeof text !== 'string' || !text.trim()) {
    return json({ error: 'text must be a non-empty string' }, STATUS.BAD_REQUEST);
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return json({ error: `text exceeds ${MAX_TEXT_LENGTH} characters` }, STATUS.BAD_REQUEST);
  }

  if (typeof from !== 'string' || typeof to !== 'string') {
    return json({ error: 'from and to must be strings' }, STATUS.BAD_REQUEST);
  }

  const sourceLang = from.trim();
  const targetLang = to.trim();

  if (!sourceLang || !targetLang) {
    return json({ error: 'from and to must be non-empty strings' }, STATUS.BAD_REQUEST);
  }

  try {
    const result = await translate(text, { from: sourceLang, to: targetLang });
    return json({
      translatedText: result.text,
      from: result.raw?.src ?? sourceLang,
      to: targetLang,
    });
  } catch (err) {
    // Unofficial endpoint rate-limits shared datacenter IPs with TooManyRequestsError
    const status = err?.name === RATE_LIMIT_ERROR ? STATUS.TOO_MANY_REQUESTS : STATUS.INTERNAL_ERROR;
    return json({ error: err?.message || 'Translation failed' }, status);
  }
}

export function OPTIONS() {
  return new Response(null, { status: STATUS.NO_CONTENT, headers: CORS_HEADERS });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  return handleTranslate({
    text: searchParams.get('text'),
    from: searchParams.get('from') || DEFAULT_FROM,
    to: searchParams.get('to') || DEFAULT_TO,
  });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, STATUS.BAD_REQUEST);
  }
  return handleTranslate(body);
}