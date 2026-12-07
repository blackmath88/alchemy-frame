import { Effect, Schema } from 'effect'
import { Command } from 'foldkit'
import { Message } from './message.ts'
import { readCampaignCounts } from './storage.ts'

export const ReadCampaignCounts = Command.define('ReadCampaignCounts', {
  messages: [Message.LoadedCampaignCounts, Message.FailedCampaignCounts],
  execute: Effect.tryPromise({
    try: async () => Message.LoadedCampaignCounts({ counts: await readCampaignCounts() }),
    catch: error => Message.FailedCampaignCounts({ reason: String(error) }),
  }).pipe(Effect.catch(message => Effect.succeed(message))),
})

export const ExportOriginal = Command.define('ExportOriginal', {
  args: { url: Schema.String, filename: Schema.String },
  messages: [Message.CompletedFolderExport, Message.FailedFolderExport],
  execute: ({ url, filename }) => Effect.tryPromise({
    try: async () => {
      const host = window as Window & { showDirectoryPicker?: (options: {mode: 'readwrite'}) => Promise<FileSystemDirectoryHandle> }
      if (!host.showDirectoryPicker) { throw Error('Folder export is unavailable here. Use Download.') }
      const directory = await host.showDirectoryPicker({ mode: 'readwrite' })
      const encoded = url.split(',')[1]
      if (!encoded || !url.startsWith('data:image/')) { throw Error('Original bytes unavailable') }
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
      try {
        await directory.getFileHandle(filename)
        throw Error('An export with this name already exists. Choose another folder.')
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NotFoundError')) { throw error }
      }
      const file = await directory.getFileHandle(filename, { create: true })
      const stream = await file.createWritable()
      await stream.write(bytes)
      await stream.close()
      return Message.CompletedFolderExport()
    },
    catch: error => Message.FailedFolderExport({ reason: String(error) }),
  }).pipe(Effect.catch(message => Effect.succeed(message))),
})
