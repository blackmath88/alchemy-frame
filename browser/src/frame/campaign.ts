import { Effect } from 'effect'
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
