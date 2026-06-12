# SwapDeck Reddit Bot

Official community bot for [r/SwapDeckTrading](https://www.reddit.com/r/SwapDeckTrading/),
operated by **Meredosia Tech LLC** (the team behind [SwapDeck](https://swapdeck.meredosiatech.com),
a free card-trading companion app for Coin Master and Monopoly GO).

## What it does

- Posts a **weekly community stats thread** to r/SwapDeckTrading (a subreddit we
  moderate): most-wanted cards, trades completed, new-trader counts — generated
  from our own app's aggregate data.
- **Reads replies and mentions** so our team can respond to community members
  promptly.

## What it deliberately does NOT do

- No posting outside our own subreddit.
- No data collection, archiving, or resale; no AI/ML training on Reddit data.
- No vote manipulation, no DMs, no engagement automation.

## Compliance

- Authenticates via OAuth2 (refresh token; no password storage).
- Unique descriptive User-Agent: `windows:swapdeck-bot:v1.0 (by /u/<operator>)`.
- Respects free-tier rate limits (well under 100 QPM — typical usage is a few
  requests per day).
- Built per Reddit's [Responsible Builder Policy](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy),
  Developer Terms, and Data API Terms.

## Usage

```
node reddit-cli.js auth                      # one-time OAuth (opens browser)
node reddit-cli.js post <sub> <title> <bodyfile.md>
node reddit-cli.js inbox                     # unread replies/mentions
node reddit-cli.js read <sub> [limit]        # newest posts in a subreddit
```

Credentials are read from environment variables (`REDDIT_CLIENT_ID`,
`REDDIT_CLIENT_SECRET`, `REDDIT_REFRESH_TOKEN`) — never committed.

## Contact

support@meredosiatech.com
