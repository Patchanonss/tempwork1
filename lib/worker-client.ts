import type { WorkerInboundMessage, WorkerOutboundMessage } from "@/types/dataset";
import type { ArcherWorkbook } from "@/lib/archer-workbook";

export type ProgressCallback = (stage: string, pct: number) => void;

export async function processArcherWithWorker(file: File, onProgress?: ProgressCallback): Promise<ArcherWorkbook> {
  const buffer = await file.arrayBuffer();
  const request: WorkerInboundMessage = { type: "PROCESS_ARCHER", payload: { fileBuffer: buffer } };
  // Keep the URL expression inline so Webpack can bundle the worker as a separate chunk.
  const worker = new Worker(new URL("@/workers/data-processor.worker.ts", import.meta.url), { type: "module" });

  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<WorkerOutboundMessage>) => {
      if (data.type === "PROGRESS") {
        onProgress?.(data.payload.stage, data.payload.pct);
        return;
      }
      worker.terminate();
      if (data.type === "ARCHER_DONE") resolve(data.payload);
      else reject(new Error(data.payload.message));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error("The workbook worker could not finish processing."));
    };
    try {
      worker.postMessage(request, [buffer]);
    } catch (error) {
      worker.terminate();
      reject(error);
    }
  });
}
