import type { WorkerInboundMessage, WorkerOutboundMessage } from "@/types/dataset";

export type ProgressCallback = (stage: string, pct: number) => void;

export async function processFileWithWorker(file: File, onProgress?: ProgressCallback) {
  const buffer = await file.arrayBuffer();
  return runWorker(
    { type: "PROCESS_FILE", payload: { fileBuffer: buffer, fileName: file.name } },
    "DONE", onProgress, [buffer],
  );
}

export async function processArcherWithWorker(file: File, onProgress?: ProgressCallback) {
  const buffer = await file.arrayBuffer();
  return runWorker(
    { type: "PROCESS_ARCHER", payload: { fileBuffer: buffer } },
    "ARCHER_DONE", onProgress, [buffer],
  );
}

export function processTextWithWorker(text: string, onProgress?: ProgressCallback) {
  return runWorker({ type: "PROCESS_TEXT", payload: { text } }, "DONE", onProgress);
}

type WorkerCompletion = Extract<WorkerOutboundMessage, { type: "DONE" | "ARCHER_DONE" }>;

function runWorker<Type extends WorkerCompletion["type"]>(
  request: WorkerInboundMessage,
  completion: Type,
  onProgress?: ProgressCallback,
  transfer?: Transferable[],
): Promise<Extract<WorkerCompletion, { type: Type }>["payload"]>;
function runWorker(
  request: WorkerInboundMessage,
  completion: WorkerCompletion["type"],
  onProgress?: ProgressCallback,
  transfer: Transferable[] = [],
): Promise<WorkerCompletion["payload"]> {
  // Keep the URL expression inline so Webpack can bundle the worker as a separate chunk.
  const worker = new Worker(new URL("@/workers/data-processor.worker.ts", import.meta.url), { type: "module" });

  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<WorkerOutboundMessage>) => {
      if (data.type === "PROGRESS") {
        onProgress?.(data.payload.stage, data.payload.pct);
        return;
      }
      worker.terminate();
      if (data.type === completion) resolve(data.payload);
      else reject(new Error(data.type === "ERROR" ? data.payload.message : "Unexpected worker response"));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("The workbook worker could not finish processing."));
    };
    try {
      worker.postMessage(request, transfer);
    } catch (error) {
      worker.terminate();
      reject(error);
    }
  });
}
