import { analyze } from './analyzer'
import { buildTextTokens, type TextToken } from './text-tokens'

interface WorkerRequest {
  id: number
  text: string
}

interface WorkerResponse {
  id: number
  tokens?: TextToken[]
  error?: string
}

interface TokenizerWorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage(message: WorkerResponse): void
}

const scope = self as unknown as TokenizerWorkerScope

scope.onmessage = (event) => {
  const { id, text } = event.data
  void analyze(text)
    .then((analyzed) => {
      scope.postMessage({ id, tokens: buildTextTokens(analyzed, text) })
    })
    .catch((error: unknown) => {
      scope.postMessage({
        id,
        error: error instanceof Error ? error.message : String(error),
      })
    })
}
