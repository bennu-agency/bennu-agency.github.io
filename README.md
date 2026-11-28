# Bennu Website Setup

## Run locally

From the Downloads folder, run `node server.js`. The website is available at `http://localhost:3000/bennu-site/index.html`.

## Contact email

1. Create a Resend account and verify a sender domain.
2. Copy `.env.example` to `.env` in this folder.
3. Set `RESEND_API_KEY` and `EMAIL_FROM` to your Resend key and verified sender address.
4. Restart the Node server.

Contact requests are sent to `sayed.mohsenpp@gmail.com`. Customer email addresses are used as reply-to addresses. Do not commit `.env` or paste provider keys into browser code.

## Bennu AI assistant

Set `OPENAI_API_KEY` in `.env` and restart the server to enable AI-generated replies. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`. Without an AI key, Bennu answers common questions with built-in guided replies.

For deployment, run the Node server on a host that supports Node.js and set these values as private environment variables in the hosting dashboard.

## Search engine optimization

The home page includes Arabic page metadata, canonical and social URLs for `https://bennu-agency.com/`, Organization structured data, and a one-page XML sitemap. `robots.txt` allows the public site and excludes `/api/` endpoints from crawling.

Before launch and search submission:

1. Point `bennu-agency.com` DNS to the production host, configure HTTPS, and serve this site's files at the domain root. The domain did not resolve during setup, so its public availability is not yet verified.
2. Verify that `https://bennu-agency.com/`, `/robots.txt`, and `/sitemap.xml` are publicly reachable and that HTTP redirects to the HTTPS canonical host.
3. Add the verified site to Google Search Console and Bing Webmaster Tools, then submit `https://bennu-agency.com/sitemap.xml`.
4. Confirm the contact details, service areas, and final brand assets are accurate. Replace the current logo/social-preview asset if it still displays a different domain before using it in search or social metadata.

Search engines cannot crawl or index the site until DNS and hosting are active. Do not submit the sitemap while the domain is unavailable.
