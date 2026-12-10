import { Data } from 'effect'

export class AccessDeniedError extends Data.TaggedError('AccessDeniedError') {
  get message() {
    return 'denied'
  }
}

export class ResourceMissingError extends Data.TaggedError(
  'ResourceMissingError',
) {
  get message() {
    return 'missing'
  }
}

export class CaptureConflictError extends Data.TaggedError(
  'CaptureConflictError',
) {
  get message() {
    return 'conflict'
  }
}

export class WrongBindingError extends Data.TaggedError('WrongBindingError') {
  get message() {
    return 'wrong-binding'
  }
}

export class InvalidUploadError extends Data.TaggedError('InvalidUploadError') {
  get message() {
    return 'invalid upload'
  }
}

export class UploadQuotaError extends Data.TaggedError('UploadQuotaError') {}

export class DamagedOriginalError extends Data.TaggedError(
  'DamagedOriginalError',
) {
  get message() {
    return 'damaged original'
  }
}

export class VolumeUnavailableError extends Data.TaggedError(
  'VolumeUnavailableError',
) {
  get message() {
    return this.reason
  }
}

export class IppProtocolError extends Data.TaggedError('IppProtocolError') {
  get message() {
    return `ipp-error (${this.operation}: 0x${Number(this.statusCode ?? 0)
      .toString(16)
      .padStart(4, '0')}): ${this.detail}`
  }
}
