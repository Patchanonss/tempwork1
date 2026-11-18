/**
 * lib/worker-client.ts
 *
 * Clean Promise-based wrapper around data-processor.worker.ts
 * Called from React components (Main Thread) — does NOT import the Worker directly;
 * instead it uses the standard Next.js / Webpack Worker URL pattern so the
 * bundler can resolve and chunk it properly.
 *
 * Usage:
 *   const result = await processFileWithWorker(file, onProgress)
 *   const result = await processTextWithWorker(text, onProgress)
 */

import type { WorkerResult, WorkerOutboundMessage } from "@/types/dataset";

export type ProgressCallback = (stage: string, pct: number) => void;

// ─── File Processor ───────────────────────────────────────────────────────────

/**
 * Sends a File to the Web Worker for processing.
 * Transfers the ArrayBuffer for zero-copy performance.
 * Returns a WorkerResult when done or throws on error.
 */
export async function processFileWithWorker(
  file: File,
  onProgress?: ProgressCallback
): Promise<WorkerResult> {
  const buffer = await file.arrayBuffer();
  const worker = createWorker();

  return new Promise((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      handleMessage(event.data, resolve, reject, onProgress, worker);
    };
    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message ?? "Worker crashed unexpectedly"));
    };
    // Transfer the buffer (zero-copy) — the buffer is neutered on Main Thread
    worker.postMessage(
      { type: "PROCESS_FILE", payload: { fileBuffer: buffer, fileName: file.name } },
      [buffer]
    );
  });
}

// ─── Text / Paste Processor ───────────────────────────────────────────────────

/**
 * Sends pasted text to the Web Worker for processing.
 */
export async function processTextWithWorker(
  text: string,
  onProgress?: ProgressCallback
): Promise<WorkerResult> {
  const worker = createWorker();

  return new Promise((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      handleMessage(event.data, resolve, reject, onProgress, worker);
    };
    worker.onerror = (err) => {
      worker.terminate();
      reject(new Error(err.message ?? "Worker crashed unexpectedly"));
    };
    worker.postMessage({ type: "PROCESS_TEXT", payload: { text } });
  });
}

// ─── Shared Helpers ───────────────────────────────────────────────────────────

function createWorker(): Worker {
  // Using `new URL(…, import.meta.url)` with { type: 'module' } tells
  // Webpack to bundle this file as a separate chunk and handle
  // module resolution within the Worker context.
  return new Worker(
    new URL("@/workers/data-processor.worker.ts", import.meta.url),
    { type: "module" }
  );
}

function handleMessage(
  msg: WorkerOutboundMessage,
  resolve: (r: WorkerResult) => void,
  reject: (e: Error) => void,
  onProgress: ProgressCallback | undefined,
  worker: Worker
) {
  if (msg.type === "PROGRESS") {
    onProgress?.(msg.payload.stage, msg.payload.pct);
  } else if (msg.type === "DONE") {
    worker.terminate();
    resolve(msg.payload);
  } else if (msg.type === "ERROR") {
    worker.terminate();
    reject(new Error(msg.payload.message));
  }
}
