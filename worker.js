
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';

    const allowed = (env.ALLOWED_ORIGINS || '')
      .split(',')
      .map(x => x.trim());

    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization',
      'Vary': 'Origin'
    };

    if (!allowed.includes(origin)) {
      return new Response('Origin denied', { status: 403 });
    }

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers });
    }

    if (req.method !== 'POST') {
      return new Response('Method denied', { status: 405 });
    }

    const token = (req.headers.get('Authorization') || '')
      .replace(/^Bearer /, '');

    if (
      !token ||
      !env.VERIFY_FIREBASE_TOKEN ||
      !await env.VERIFY_FIREBASE_TOKEN(token)
    ) {
      return Response.json(
        { error: 'Authentication failed' },
        { status: 401, headers }
      );
    }

    let body;

    try {
      body = await req.json();
    } catch {
      return Response.json(
        { error: 'Invalid JSON' },
        { status: 400, headers }
      );
    }

    if (
      !body.prompt ||
      typeof body.prompt !== 'string' ||
      body.prompt.length > 4000
    ) {
      return Response.json(
        { error: 'Prompt required (max 4000 chars)' },
        { status: 400, headers }
      );
    }

    try {
      const output = await env.AI.run(
        '@cf/meta/llama-3.1-8b-instruct',
        {
          messages: [
            {
              role: 'system',
              content:
                'You are a safe multilingual assistant for AYNA BOOK.'
            },
            {
              role: 'user',
              content: body.prompt
            }
          ],
          max_tokens: 700
        }
      );

      return Response.json(
        { response: output.response },
        { headers }
      );

    } catch (error) {
      return Response.json(
        { error: 'AI temporarily unavailable' },
        { status: 502, headers }
      );
    }
  }
};
