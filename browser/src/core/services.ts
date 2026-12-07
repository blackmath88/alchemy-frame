// Capability contracts. Both implementations provide these with different
// Layers; the booth operations in booth.ts only ever see these shapes.
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import type {
  Booth,
  BoothId,
  CaptionUnavailable,
  EventId,
  Job,
  PartyEvent,
  PhotoId,
  PrintUnavailable,
  ProcessingCrashed,
  StorageUnavailable,
} from "./model.ts";

/** Object storage, deliberately shaped like the subset of R2 we need. */
export class PhotoStore extends Context.Service<
  PhotoStore,
  {
    /** Write once. Returns false if the key already existed (nothing written). */
    readonly putIfAbsent: (key: string, bytes: Uint8Array) => Effect.Effect<boolean, StorageUnavailable>;
    /** Overwrite (derived artefacts are recomputable and idempotent). */
    readonly put: (key: string, bytes: Uint8Array) => Effect.Effect<void, StorageUnavailable>;
    readonly get: (key: string) => Effect.Effect<Uint8Array | null, StorageUnavailable>;
    readonly list: (prefix: string) => Effect.Effect<ReadonlyArray<string>, StorageUnavailable>;
  }
>()("PhotoBooth/PhotoStore") {}

/** Producer side of the processing queue. Delivery/ack/retry belong to the host. */
export class JobQueue extends Context.Service<
  JobQueue,
  { readonly send: (job: Job) => Effect.Effect<void, StorageUnavailable> }
>()("PhotoBooth/JobQueue") {}

/** Optional AI capability: an explicit contract, a fixture provider, no model calls. */
export class Captioner extends Context.Service<
  Captioner,
  {
    readonly caption: (photoId: PhotoId, image: Uint8Array) => Effect.Effect<string, CaptionUnavailable>;
  }
>()("PhotoBooth/Captioner") {}

/** Known events and booths. Fixture-backed in both implementations. */
export class Registry extends Context.Service<
  Registry,
  {
    readonly events: ReadonlyArray<PartyEvent>;
    readonly booths: ReadonlyArray<Booth>;
    readonly event: (eventId: EventId) => PartyEvent | undefined;
    readonly booth: (eventId: EventId, boothId: BoothId) => Booth | undefined;
  }
>()("PhotoBooth/Registry") {}

/** Fault injection points used by tests and the demo UI. Inert in production layers. */
export type FaultPoint = "thumbnail.crash" | "store.down";
export class Faults extends Context.Service<
  Faults,
  { readonly check: (point: FaultPoint, photoId: PhotoId) => Effect.Effect<void, ProcessingCrashed | StorageUnavailable> }
>()("PhotoBooth/Faults") {}

/** Print receipts: a booth asks for a printed copy; a printer host drains the spool. */
export interface PrintJob {
  /** Logical print id: same photo + same booth request id = same print, however often delivered. */
  readonly printId: string;
  readonly photoId: PhotoId;
  readonly eventId: EventId;
  readonly copies: number;
}
export class PrintSpooler extends Context.Service<
  PrintSpooler,
  { readonly submit: (job: PrintJob) => Effect.Effect<void, StorageUnavailable | PrintUnavailable> }
>()("PhotoBooth/PrintSpooler") {}
