// Local operating mode: in-memory storage, an in-process queue with leases and
// bounded retries, a fixture caption provider. Runs in Node, Vitest and the
// browser. Both implementations use these adapters for local mode; they differ
// in how the CLOUD adapters are declared and bound (see conventional/, alchemy/).
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import { fixtureCaption, process } from "./booth.ts";
import { FIXTURE_BOOTHS, FIXTURE_EVENTS } from "./fixtures.ts";
import {
  CaptionUnavailable,
  ProcessingCrashed,
  StorageUnavailable,
  type Booth,
  type Job,
  type PartyEvent,
} from "./model.ts";
import { Captioner, Faults, JobQueue, PhotoStore, PrintSpooler, Registry, type FaultPoint, type PrintJob } from "./services.ts";

/** Labels every adapter call with the implementation and resource that served it. */
export const adapterSpan = (op: string, layer: string, resource: string, attrs: Record<string, unknown> = {}) =>
  Effect.withSpan(op, { attributes: { "impl.layer": layer, "resource.logical": resource, ...attrs } });

/** Shared, inspectable world for the local mode. */
export class LocalWorld {
  readonly objects = new Map<string, Uint8Array>();
  readonly faults = new Set<FaultPoint>();
  readonly queue = new LocalQueue();
  readonly prints: PrintJob[] = [];
  readonly booths: Booth[] = [...FIXTURE_BOOTHS];
  readonly events: PartyEvent[] = [...FIXTURE_EVENTS];
  modelGrant = true;
}

export const MemoryStore = (world: LocalWorld, resource = "Photos") =>
  Layer.succeed(PhotoStore, {
    putIfAbsent: (key, bytes) =>
      Effect.suspend(() => {
        if (world.faults.has("store.down")) {
          return Effect.fail(new StorageUnavailable({ operation: "put", key, cause: "local store offline (injected)" }));
        }
        if (world.objects.has(key)) return Effect.succeed(false);
        world.objects.set(key, bytes);
        return Effect.succeed(true);
      }).pipe(adapterSpan("PhotoStore.putIfAbsent", "MemoryStore", resource, { key })),
    put: (key, bytes) =>
      Effect.suspend(() => {
        if (world.faults.has("store.down")) {
          return Effect.fail(new StorageUnavailable({ operation: "put", key, cause: "local store offline (injected)" }));
        }
        world.objects.set(key, bytes);
        return Effect.void;
      }).pipe(adapterSpan("PhotoStore.put", "MemoryStore", resource, { key })),
    get: (key) =>
      Effect.suspend(() =>
        world.faults.has("store.down")
          ? Effect.fail(new StorageUnavailable({ operation: "get", key, cause: "local store offline (injected)" }))
          : Effect.succeed(world.objects.get(key) ?? null),
      ).pipe(adapterSpan("PhotoStore.get", "MemoryStore", resource, { key })),
    list: (prefix) =>
      Effect.sync(() => [...world.objects.keys()].filter((k) => k.startsWith(prefix)).sort()).pipe(
        adapterSpan("PhotoStore.list", "MemoryStore", resource, { prefix }),
      ),
  });

export interface Delivery {
  readonly id: number;
  readonly job: Job;
  attempts: number;
  state: "queued" | "in-flight" | "done" | "dead";
  lastError: string | null;
}

/** In-process queue with the same delivery semantics we rely on from Cloudflare Queues. */
export class LocalQueue {
  readonly deliveries: Delivery[] = [];
  private seq = 0;
  readonly maxAttempts = 3;
  enqueue(job: Job) {
    this.seq += 1;
    this.deliveries.push({ id: this.seq, job, attempts: 0, state: "queued", lastError: null });
  }
  pending() {
    return this.deliveries.filter((d) => d.state === "queued");
  }
  /** Simulated visibility timeout: in-flight messages whose consumer died are redelivered. */
  redeliverInFlight() {
    const stuck = this.deliveries.filter((d) => d.state === "in-flight");
    for (const d of stuck) d.state = "queued";
    return stuck.length;
  }
}

export const LocalJobQueue = (world: LocalWorld, resource = "Jobs") =>
  Layer.succeed(JobQueue, {
    send: (job) =>
      Effect.sync(() => world.queue.enqueue(job)).pipe(
        adapterSpan("JobQueue.send", "LocalJobQueue", resource, { "job.kind": job.kind, "photo.id": job.photoId }),
      ),
  });

export const FixtureCaptioner = (world: LocalWorld) =>
  Layer.succeed(Captioner, {
    caption: (photoId, bytes) =>
      Effect.suspend(() =>
        world.modelGrant
          ? Effect.succeed(fixtureCaption(photoId, bytes))
          : Effect.fail(
              new CaptionUnavailable({ photoId, reason: "missing-model-grant", detail: "no grant for model 'caption-fixture'" }),
            ),
      ).pipe(adapterSpan("Captioner.caption", "FixtureCaptioner", "AI", { "photo.id": photoId })),
  });

export const WorldFaults = (world: LocalWorld) =>
  Layer.succeed(Faults, {
    check: (point, photoId) =>
      Effect.suspend((): Effect.Effect<void, ProcessingCrashed | StorageUnavailable> => {
        if (!world.faults.has(point)) return Effect.void;
        return point === "store.down"
          ? Effect.fail(new StorageUnavailable({ operation: "put", key: photoId, cause: "injected" }))
          : Effect.fail(new ProcessingCrashed({ photoId, kind: "thumbnail", detail: "worker crashed mid-job (injected)" }));
      }),
  });

export const NoFaults = Layer.succeed(Faults, { check: () => Effect.void });

export const FixtureRegistry = (events: ReadonlyArray<PartyEvent> = FIXTURE_EVENTS, booths: ReadonlyArray<Booth> = FIXTURE_BOOTHS) =>
  Layer.succeed(Registry, {
    events,
    booths,
    event: (id) => events.find((e) => e.eventId === id),
    booth: (eventId, boothId) => booths.find((b) => b.eventId === eventId && b.boothId === boothId),
  });

/** Registry over the world's mutable lists: adding a booth is a data change, not a code change. */
export const WorldRegistry = (world: LocalWorld) =>
  Layer.succeed(Registry, {
    get events() {
      return world.events;
    },
    get booths() {
      return world.booths;
    },
    event: (id) => world.events.find((e) => e.eventId === id),
    booth: (eventId, boothId) => world.booths.find((b) => b.eventId === eventId && b.boothId === boothId),
  });

export const LocalPrintSpooler = (world: LocalWorld) =>
  Layer.succeed(PrintSpooler, {
    submit: (job) => Effect.sync(() => void world.prints.push(job)).pipe(adapterSpan("PrintSpooler.submit", "LocalPrintSpooler", "PrintJobs", { "photo.id": job.photoId, "print.id": job.printId })),
  });

/** Everything the booth operations need, in local mode. */
export const LocalLayer = (world: LocalWorld) =>
  Layer.mergeAll(MemoryStore(world), LocalJobQueue(world), FixtureCaptioner(world), WorldFaults(world), WorldRegistry(world), LocalPrintSpooler(world));

export interface DrainResult {
  readonly processed: number;
  readonly retried: number;
  readonly dead: number;
  readonly crashed: number;
}

/**
 * Local consumer loop: take queued deliveries, run the shared `process`, ack on
 * success, retry on typed failure, dead-letter after maxAttempts. A
 * `ProcessingCrashed` models the consumer dying: the delivery stays in-flight
 * until `redeliverInFlight` (visibility timeout) puts it back.
 */
export const drain = (world: LocalWorld) =>
  Effect.gen(function* () {
    let processed = 0, retried = 0, dead = 0, crashed = 0;
    for (const d of world.queue.pending()) {
      d.state = "in-flight";
      d.attempts += 1;
      const exit = yield* Effect.exit(
        process(d.job).pipe(
          Effect.withSpan("queue.deliver", {
            attributes: { requirement: "R5.recoverable-processing", "delivery.id": d.id, "delivery.attempt": d.attempts, "impl.layer": "LocalQueueConsumer", "resource.logical": "Jobs" },
          }),
        ),
      );
      if (Exit.isSuccess(exit)) {
        d.state = "done";
        d.lastError = null;
        processed++;
        continue;
      }
      const error = Cause.squash(exit.cause) as { _tag?: string };
      d.lastError = error._tag ?? "Defect";
      if (error._tag === "ProcessingCrashed") {
        crashed++; // stays in-flight: the consumer is gone
      } else if (d.attempts >= world.queue.maxAttempts) {
        d.state = "dead";
        dead++;
      } else {
        d.state = "queued";
        retried++;
      }
    }
    return { processed, retried, dead, crashed } satisfies DrainResult;
  });
