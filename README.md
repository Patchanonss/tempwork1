# Archer Report

Generate a monthly AMS dashboard and a three-page PDF from an Archer workbook.

## Run locally

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000), choose a workbook, select a report month, and use **Download PDF**. Open counts on the dashboard to review the contributing records by Tracking ID.

## Completed

- Workbook import, month selection, Dashboard, Tracking ID review, and PDF export.
- Optional AI insights in the Dashboard and PDF. The first section includes Table 2 totals for Issues and CRs.
- The SLA chart labels the percentage in its center **Beyond SLA**.

For current status and outstanding work, see [implementation status](implement.md) and [verification](Test-criteria.md).

## Archer AI report analysis

Select **Include AI insights in preview and PDF** after choosing a report month. Open **Review AI observations and evidence** to review the cited rows. Workbook imports, calculations, Tracking ID drill-down, and exports run in the browser. The request contains the seven aggregate tables, including displayed group labels and report notes about how totals are calculated. The raw workbook, row-level Notes, and Tracking IDs stay in the browser.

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
| `gemini-4-Hydrogen` | `GEMINI_API_KEY` | `gemini-4-Hydrogen` |
| `gemini-3.8-Flash` | `GEMINI_API_KEY` | `gemini-3.8-Flash` |

For example, add `ARCHER_AI_PRESET=openrouter-nemotron-ultra` and `OPENROUTER_API_KEY=your-key` to `.env.local`. If no preset is set, the original `ARCHER_GROQ_MODEL` and `GROQ_API_KEY` configuration still works. Preset selection does not automatically fail over between providers. Availability, rate limits, structured-output support, and data policies vary by provider and model. In particular, NVIDIA asks users not to send confidential or personal data to the Nemotron free endpoint; see its [model page](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free). Its JSON output is validated by the app but is not enforced by a provider schema.
