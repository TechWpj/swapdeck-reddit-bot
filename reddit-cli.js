#!/usr/bin/env node
/**
 * SwapDeck Reddit bot — minimal OAuth2 CLI for managing our own subreddit
 * (r/SwapDeckTrading). Zero dependencies: Node 20+ built-ins only.
 *
 * Scope: weekly stats posts to our own community + reading replies. See README
 * for the full conduct statement (Responsible Builder Policy compliant).
 *
 *   node reddit-cli.js auth                       one-time browser authorization
 *   node reddit-cli.js post <sub> <title> <file>  submit a markdown self-post
 *   node reddit-cli.js inbox                      unread replies/mentions
 *   node reddit-cli.js read <sub> [limit]         newest posts in a subreddit
 *
 * Env: REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_REFRESH_TOKEN
 *      (refresh token is printed once by `auth`; store it in your keystore)
 */
const http = require('http');
const fs = require('fs');
const crypto = require('crypto');

const UA = 'windows:swapdeck-bot:v1.0 (community bot for r/SwapDeckTrading; contact support@meredosiatech.com)';
const REDIRECT = 'http://localhost:8765/callback';
const ID = process.env.REDDIT_CLIENT_ID;
const SECRET = process.env.REDDIT_CLIENT_SECRET;

function basicAuth() {
    return 'Basic ' + Buffer.from(`${ID}:${SECRET}`).toString('base64');
}

async function tokenFromRefresh() {
    const r = await fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: { Authorization: basicAuth(), 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: process.env.REDDIT_REFRESH_TOKEN }),
    });
    const d = await r.json();
    if (!d.access_token) throw new Error('token refresh failed: ' + JSON.stringify(d));
    return d.access_token;
}

async function api(method, path, body) {
    const token = await tokenFromRefresh();
    const r = await fetch('https://oauth.reddit.com' + path, {
        method,
        headers: {
            Authorization: 'Bearer ' + token, 'User-Agent': UA,
            ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        },
        body: body ? new URLSearchParams(body) : undefined,
    });
    if (r.status === 429) throw new Error('rate limited — back off');
    return r.json();
}

async function cmdAuth() {
    if (!ID || !SECRET) { console.error('Set REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET first.'); process.exit(1); }
    const state = crypto.randomBytes(12).toString('hex');
    const url = 'https://www.reddit.com/api/v1/authorize?' + new URLSearchParams({
        client_id: ID, response_type: 'code', state, redirect_uri: REDIRECT,
        duration: 'permanent', scope: 'submit read privatemessages identity',
    });
    console.log('Open this URL in your browser and click Allow:\n\n' + url + '\n');
    const code = await new Promise((resolve, reject) => {
        const srv = http.createServer((req, res) => {
            const u = new URL(req.url, 'http://localhost:8765');
            if (u.pathname !== '/callback') { res.end(); return; }
            res.end('<h2>Authorized — you can close this tab.</h2>');
            srv.close();
            u.searchParams.get('state') === state
                ? resolve(u.searchParams.get('code'))
                : reject(new Error('state mismatch'));
        }).listen(8765);
    });
    const r = await fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: { Authorization: basicAuth(), 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
    });
    const d = await r.json();
    if (!d.refresh_token) { console.error('auth failed:', d); process.exit(1); }
    console.log('\nREDDIT_REFRESH_TOKEN=' + d.refresh_token + '\n\nStore it securely (keystore), never commit it.');
}

async function cmdPost(sub, title, file) {
    const text = fs.readFileSync(file, 'utf8');
    const d = await api('POST', '/api/submit', { sr: sub, kind: 'self', title, text, api_type: 'json' });
    const errs = d?.json?.errors || [];
    if (errs.length) throw new Error('submit failed: ' + JSON.stringify(errs));
    console.log('posted:', d?.json?.data?.url || '(ok)');
}

async function cmdInbox() {
    const d = await api('GET', '/message/unread?limit=25');
    for (const c of d?.data?.children || []) {
        const m = c.data;
        console.log(`[${m.subreddit || 'pm'}] u/${m.author}: ${(m.body || '').slice(0, 140).replace(/\n/g, ' ')}`);
    }
    if (!(d?.data?.children || []).length) console.log('(inbox zero)');
}

async function cmdRead(sub, limit = 10) {
    const d = await api('GET', `/r/${sub}/new?limit=${Math.min(limit, 25)}`);
    for (const c of d?.data?.children || []) {
        console.log(`- ${c.data.title}  (u/${c.data.author}, ${c.data.num_comments} comments)`);
    }
}

(async () => {
    const [cmd, ...a] = process.argv.slice(2);
    try {
        if (cmd === 'auth') await cmdAuth();
        else if (cmd === 'post') await cmdPost(a[0], a[1], a[2]);
        else if (cmd === 'inbox') await cmdInbox();
        else if (cmd === 'read') await cmdRead(a[0], a[1]);
        else console.log('usage: auth | post <sub> <title> <file.md> | inbox | read <sub> [limit]');
    } catch (e) { console.error('error:', e.message); process.exit(1); }
})();
