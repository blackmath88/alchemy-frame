process.env.ALCHEMY_TELEMETRY_DISABLED = '1'
process.env.DO_NOT_TRACK = '1'
await import('../companion/server.mjs')
