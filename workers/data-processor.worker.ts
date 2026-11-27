/// <reference lib="webworker" />

import { readArcherWorkbook } from "@/lib/archer-workbook";
import type { WorkerInboundMessage, WorkerOutboundMessage } from "@/types/dataset";

const worker: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

function send(message: WorkerOutboundMessage) {
  worker.postMessage(message);
}

worker.onmessage = ({ data }: MessageEvent<WorkerInboundMessage>) => {
  try {
    send({ type: "PROGRESS", payload: { stage: "Reading Archer workbook…", pct: 5 } });
    send({ type: "ARCHER_DONE", payload: readArcherWorkbook(data.payload.fileBuffer) });
  } catch (error) {
    send({
      type: "ERROR",
      payload: { message: error instanceof Error ? error.message : "Unknown worker error" },
    });
  }
};
