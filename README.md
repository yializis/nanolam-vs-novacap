# NanoLam™ vs NovaCap R2D — Interactive Comparison

Interactive capacitance derating tool comparing PolyCharge NanoLam™ polymer film capacitors against Knowles NovaCap R2D ceramic (Detonator & Pulse Energy line).

## Deploy to Vercel

### Option A: One-command deploy (fastest)

```bash
cd nanolam-comparison
npx vercel
```

Follow the prompts. Vercel auto-detects Next.js. Done.

### Option B: Connect a GitHub repo (auto-deploys on push)

1. Push this folder to a GitHub repo
2. Go to vercel.com → New Project → Import the repo
3. Vercel auto-detects Next.js, builds, and deploys
4. Every `git push` auto-deploys

### Custom domain (optional)

In Vercel dashboard → Project Settings → Domains, add e.g.:
- `compare.polycharge.com`
- `tools.polycharge.com`

Then add the CNAME record Vercel gives you to your DNS.

## Embed in Webflow

```html
<iframe 
  src="https://your-vercel-url.vercel.app" 
  width="100%" 
  height="1200" 
  frameborder="0" 
  style="border: none; border-radius: 12px;"
  loading="lazy"
></iframe>
```

## Local development

```bash
npm install
npm run dev
```

Opens at http://localhost:3000

## Data sources

- NovaCap R2D: Knowles "Detonator and Pulse Energy Capacitors" datasheet (10656/18/v1)
- NanoLam™: PolyCharge internal TCC characterization
