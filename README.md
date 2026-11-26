This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Archer AI report analysis

Upload an Archer workbook, select a report month, and click **Analyze Tables 1–7**. Open a cited table row under an observation to review the figures. Workbook imports, calculations, Tracking ID drill-down, and exports run in the browser. The request contains the seven aggregate tables, including displayed group labels and report notes about how totals are calculated. The raw workbook, row-level Notes, and Tracking IDs stay in the browser.

Mock mode uses the selected month's table values to generate example observations and runs without an API key. Set `ARCHER_INSIGHTS_MODE=mock` to select it explicitly. For Live analysis, add these variables to `.env.local` and restart Next.js.

```dotenv
ARCHER_INSIGHTS_MODE=live
ARCHER_GROQ_MODEL=openai/gpt-oss-20b
GROQ_API_KEY=your-groq-api-key
```

On Vercel, set the same variables in **Project Settings → Environment Variables** for an access-controlled Preview, then redeploy. Keep the API key server-side. Each Live analysis sends one request to the configured provider and logs latency and any token counts returned. The analysis endpoint accepts up to 32 KiB of table data and reports an error when a report exceeds that limit. [Vercel environment variables](https://vercel.com/docs/environment-variables) · [Groq Structured Outputs](https://console.groq.com/docs/structured-outputs)

To select a preset instead, set `ARCHER_AI_PRESET` and the corresponding server-side key. Presets are maintained in `lib/archer-insights/model-presets.ts`. Restart the server after changing environment variables. An unknown preset or missing key fails closed; it does not fall back to another provider.

| `ARCHER_AI_PRESET` | Key | Model |
| --- | --- | --- |
| `groq-oss-120b` | `GROQ_API_KEY` | Groq GPT-OSS 120B |
| `groq-oss-20b` | `GROQ_API_KEY` | Groq GPT-OSS 20B |
| `openrouter-nemotron-ultra` | `OPENROUTER_API_KEY` | OpenRouter Nemotron 3 Ultra free |
| `gemini-custom` | `GEMINI_API_KEY` | Set the exact model ID in `ARCHER_GEMINI_MODEL` |

For example, add `ARCHER_AI_PRESET=openrouter-nemotron-ultra` and `OPENROUTER_API_KEY=your-key` to `.env.local`. If no preset is set, the original `ARCHER_GROQ_MODEL` and `GROQ_API_KEY` configuration still works. Preset selection does not automatically fail over between providers. Availability, rate limits, structured-output support, and data policies vary by provider and model. In particular, NVIDIA asks users not to send confidential or personal data to the Nemotron free endpoint; see its [model page](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free). Its JSON output is validated by the app but is not enforced by a provider schema.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
