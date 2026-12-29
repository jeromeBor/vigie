export interface RequestOptions {
  method: 'PUT' | 'DELETE'
  body?: Record<string, unknown>
}

/**
 * How a model reaches the API. The real one is HTTP, the online demo answers in the page.
 * The result is unknown on purpose: the model checks it before anything else sees it.
 */
export type ApiRequest = (path: string, options?: RequestOptions) => Promise<unknown>
