// Shared product contract for both implementations. Nothing in this file knows
// about Cloudflare, Wrangler or Alchemy: identities, receipts and typed errors.
import * as Data from "effect/Data";

export type EventId = string & { readonly EventId: unique symbol };
export type BoothId = string & { readonly BoothId: unique symbol };
export type PhotoId = string & { readonly PhotoId: unique symbol };

export const EventId = (s: string) => s as EventId;
export const BoothId = (s: string) => s as BoothId;

/**
 * A photo's identity is derived from where and when it was captured, never from
 * a server counter: the booth can retry an upload after a dropped
 * acknowledgement and the server recognises the same photo.
 */
export const photoIdOf = (eventId: EventId, boothId: BoothId, captureSeq: number) =>
  `${eventId}.${boothId}.${String(captureSeq).padStart(4, "0")}` as PhotoId;

export interface Booth {
  readonly boothId: BoothId;
  readonly eventId: EventId;
  readonly label: string;
  /** Hue (0–360) used by the synthetic camera; makes booths visually distinct. */
  readonly hue: number;
}

export interface PartyEvent {
  readonly eventId: EventId;
  readonly title: string;
  readonly kind: "birthday" | "festival" | "wedding";
  /** Optional capabilities enabled for this event's album. */
  readonly captions: boolean;
}

export interface Capture {
  readonly eventId: EventId;
  readonly boothId: BoothId;
  readonly captureSeq: number;
}

export type ProcessingKind = "thumbnail" | "caption";

export interface Job {
  readonly photoId: PhotoId;
  readonly eventId: EventId;
  readonly kind: ProcessingKind;
}

export interface UploadReceipt {
  readonly photoId: PhotoId;
  readonly status: "accepted" | "duplicate";
  readonly digest: string;
  readonly jobs: ReadonlyArray<ProcessingKind>;
}

export interface AlbumPhoto {
  readonly photoId: PhotoId;
  readonly boothId: BoothId;
  readonly digest: string;
  readonly thumbnail: Uint8Array | null;
  readonly caption: string | null;
}

/** A reader's grant is scoped to exactly one event. */
export interface AlbumGrant {
  readonly readerId: string;
  readonly eventId: EventId;
}

// ---------- typed errors: what an operator or agent needs to explain a failure ----------

export class StorageUnavailable extends Data.TaggedError("StorageUnavailable")<{
  readonly operation: "put" | "get" | "list";
  readonly key: string;
  readonly cause: string;
}> {}

export class AlbumAccessDenied extends Data.TaggedError("AlbumAccessDenied")<{
  readonly readerId: string;
  readonly grantedEvent: EventId;
  readonly requestedEvent: EventId;
}> {}

export class UnknownBooth extends Data.TaggedError("UnknownBooth")<{
  readonly boothId: BoothId;
  readonly eventId: EventId;
}> {}

export class OriginalMissing extends Data.TaggedError("OriginalMissing")<{
  readonly photoId: PhotoId;
}> {}

export class CaptionUnavailable extends Data.TaggedError("CaptionUnavailable")<{
  readonly photoId: PhotoId;
  readonly reason: "missing-model-grant" | "provider-error";
  readonly detail: string;
}> {}

export class ProcessingCrashed extends Data.TaggedError("ProcessingCrashed")<{
  readonly photoId: PhotoId;
  readonly kind: ProcessingKind;
  readonly detail: string;
}> {}

export type ProcessingError = StorageUnavailable | OriginalMissing | CaptionUnavailable | ProcessingCrashed;

/** The optional print capability is not installed on this deployment. */
export class PrintUnavailable extends Data.TaggedError("PrintUnavailable")<{ readonly reason: string }> {}
