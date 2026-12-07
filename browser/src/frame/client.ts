import { apply, redeem, type Input } from './domain.ts'
import { transact } from './storage.ts'
export const runtimeLabel = 'LIVE BROWSER'
export const roleBound = false
export async function access(
  scope: string,
  persistent: boolean,
  input?: Input,
) {
  return transact(
    scope,
    persistent,
    input ? album => apply(album, scope, input) : undefined,
  )
}
export async function claim(
  scope: string,
  persistent: boolean,
  ticket: string,
) {
  return redeem(await access(scope, persistent), ticket)
}
