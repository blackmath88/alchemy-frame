// The product operations. Identical in both implementations: they depend only
// on the capability contracts in services.ts.
import * as Effect from "effect/Effect";
import * as image from "./image.ts";
import {
  AlbumAccessDenied,
  OriginalMissing,
  UnknownBooth,
  photoIdOf,
  type AlbumGrant,
  type AlbumPhoto,
  type BoothId,
  type Capture,
  type EventId,
  type Job,
  type PhotoId,
  type ProcessingKind,
  type UploadReceipt,
} from "./model.ts";
import { Captioner, Faults, JobQueue, PhotoStore, PrintSpooler, Registry, type PrintJob } from "./services.ts";

export const keys = {
  original: (eventId: EventId, photoId: PhotoId) => `events/${eventId}/originals/${photoId}`,
  thumbnail: (eventId: EventId, photoId: PhotoId) => `events/${eventId}/thumbs/${photoId}`,
  caption: (eventId: EventId, photoId: PhotoId) => `events/${eventId}/captions/${photoId}`,
  originals: (eventId: EventId) => `events/${eventId}/originals/`,
  print: (eventId: EventId, printId: string) => `events/${eventId}/prints/${printId}`,
};

const text = new TextEncoder();
const untext = new TextDecoder();

/**
 * Booth upload. Idempotent: the photo id comes from the capture, the original
 * is written once, and a repeated upload re-enqueues only processing that has
 * not produced its artefact yet (covers a crash between write and enqueue).
 */
export const upload = Effect.fn("booth.upload")(function* (cap: Capture, bytes: Uint8Array) {
  const registry = yield* Registry;
  const store = yield* PhotoStore;
  const queue = yield* JobQueue;
  const photoId = photoIdOf(cap.eventId, cap.boothId, cap.captureSeq);
  const fingerprint = image.digest(bytes);
  yield* Effect.annotateCurrentSpan({
    requirement: "R2.idempotent-upload",
    "event.id": cap.eventId,
    "booth.id": cap.boothId,
    "photo.id": photoId,
    "photo.digest": fingerprint,
  });
  const event = registry.event(cap.eventId);
  if (!event || !registry.booth(cap.eventId, cap.boothId)) {
    return yield* new UnknownBooth({ boothId: cap.boothId, eventId: cap.eventId });
  }
  const created = yield* store.putIfAbsent(keys.original(cap.eventId, photoId), bytes);
  const wanted: ProcessingKind[] = event.captions ? ["thumbnail", "caption"] : ["thumbnail"];
  const pending: ProcessingKind[] = [];
  for (const kind of wanted) {
    const key = kind === "thumbnail" ? keys.thumbnail(cap.eventId, photoId) : keys.caption(cap.eventId, photoId);
    if (created || (yield* store.get(key)) === null) pending.push(kind);
  }
  for (const kind of pending) yield* queue.send({ photoId, eventId: cap.eventId, kind });
  yield* Effect.annotateCurrentSpan({ "upload.status": created ? "accepted" : "duplicate", "jobs.enqueued": pending.join(",") });
  return {
    photoId,
    status: created ? "accepted" : "duplicate",
    digest: fingerprint,
    jobs: pending,
  } satisfies UploadReceipt;
});

/**
 * One processing job. Idempotent: derived artefacts are pure functions of the
 * original, so redelivery after a crash rewrites identical bytes. The original
 * is only ever read here.
 */
export const process = Effect.fn("process.job")(function* (job: Job) {
  const store = yield* PhotoStore;
  const faults = yield* Faults;
  yield* Effect.annotateCurrentSpan({
    requirement: job.kind === "thumbnail" ? "R6.thumbnail" : "R7.caption-optional",
    "event.id": job.eventId,
    "photo.id": job.photoId,
    "job.kind": job.kind,
  });
  const original = yield* store.get(keys.original(job.eventId, job.photoId));
  if (original === null) return yield* new OriginalMissing({ photoId: job.photoId });
  if (job.kind === "thumbnail") {
    yield* faults.check("thumbnail.crash", job.photoId);
    const thumb = image.thumbnail(original);
    yield* store.put(keys.thumbnail(job.eventId, job.photoId), thumb);
    yield* Effect.annotateCurrentSpan({ "thumbnail.digest": image.digest(thumb) });
  } else {
    const captioner = yield* Captioner;
    const caption = yield* captioner.caption(job.photoId, original);
    yield* store.put(keys.caption(job.eventId, job.photoId), text.encode(caption));
  }
});

/** Read one event's album. The grant is checked before any storage access. */
export const readAlbum = Effect.fn("album.read")(function* (grant: AlbumGrant, eventId: EventId) {
  const store = yield* PhotoStore;
  yield* Effect.annotateCurrentSpan({
    requirement: "R3.event-isolation",
    "event.id": eventId,
    "reader.id": grant.readerId,
    "grant.event": grant.eventId,
  });
  if (grant.eventId !== eventId) {
    return yield* new AlbumAccessDenied({ readerId: grant.readerId, grantedEvent: grant.eventId, requestedEvent: eventId });
  }
  const originals = yield* store.list(keys.originals(eventId));
  const photos: AlbumPhoto[] = [];
  for (const key of originals) {
    const photoId = key.slice(keys.originals(eventId).length) as PhotoId;
    const original = yield* store.get(key);
    const thumb = yield* store.get(keys.thumbnail(eventId, photoId));
    const caption = yield* store.get(keys.caption(eventId, photoId));
    photos.push({
      photoId,
      boothId: photoId.split(".")[1] as BoothId,
      digest: original ? image.digest(original) : "missing",
      thumbnail: thumb,
      caption: caption ? untext.decode(caption) : null,
    });
  }
  yield* Effect.annotateCurrentSpan({ "album.size": photos.length });
  return photos;
});

/** Deterministic fixture provider for the caption contract. */
export const fixtureCaption = (photoId: PhotoId, bytes: Uint8Array) => {
  const tone = image.dominantTone(bytes);
  const guests = 1 + (Number(photoId.split(".")[2]) % 3);
  return `${guests} ${guests === 1 ? "guest" : "guests"} against a ${tone} backdrop`;
};

/**
 * Print lifecycle, made explicit (R9):
 *   accepted  — the request was valid (photo exists) and given a logical printId
 *   queued    — the job was handed to the print queue
 *   printed   — a printer consumer wrote a durable receipt (the only terminal success)
 * `printPhoto` can only ever report "queued": it has no way to know a consumer exists.
 */
export const printIdOf = (photoId: PhotoId, requestId: string) => `${photoId}.print.${requestId}`;

export const printPhoto = Effect.fn("booth.print")(function* (eventId: EventId, photoId: PhotoId, copies: number, requestId = "1") {
  const store = yield* PhotoStore;
  const spooler = yield* PrintSpooler;
  const printId = printIdOf(photoId, requestId);
  yield* Effect.annotateCurrentSpan({ requirement: "R9.print", "event.id": eventId, "photo.id": photoId, "print.id": printId, "print.copies": copies });
  if ((yield* store.get(keys.original(eventId, photoId))) === null) return yield* new OriginalMissing({ photoId });
  const receipt = yield* store.get(keys.print(eventId, printId));
  if (receipt !== null) return { printId, photoId, copies, status: "printed" as const };
  yield* spooler.submit({ printId, photoId, eventId, copies });
  yield* Effect.annotateCurrentSpan({ "print.status": "queued" });
  return { printId, photoId, copies, status: "queued" as const };
});

/** Printer consumer: writes the durable receipt once. Duplicate deliveries find it and do nothing. */
export const processPrint = Effect.fn("print.process")(function* (job: PrintJob) {
  const store = yield* PhotoStore;
  yield* Effect.annotateCurrentSpan({ requirement: "R9.print", "event.id": job.eventId, "photo.id": job.photoId, "print.id": job.printId });
  if ((yield* store.get(keys.original(job.eventId, job.photoId))) === null) return yield* new OriginalMissing({ photoId: job.photoId });
  const written = yield* store.putIfAbsent(keys.print(job.eventId, job.printId), text.encode(JSON.stringify({ copies: job.copies, printer: "synthetic-printer-1" })));
  yield* Effect.annotateCurrentSpan({ "print.receipt": written ? "written" : "already-present" });
  return { printId: job.printId, receipt: written ? ("written" as const) : ("duplicate-delivery" as const) };
});

/** Read-only status: printed only if a receipt exists; otherwise queued (or never requested). */
export const printStatus = Effect.fn("print.status")(function* (eventId: EventId, printId: string) {
  const store = yield* PhotoStore;
  return { printId, status: (yield* store.get(keys.print(eventId, printId))) === null ? ("not-printed" as const) : ("printed" as const) };
});
