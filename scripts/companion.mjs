process.env.ALCHEMY_TELEMETRY_DISABLED = '1'
process.env.DO_NOT_TRACK = '1'
const { main } = await import('../companion/server.mjs')
await main()
