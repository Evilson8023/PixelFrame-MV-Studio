export interface ParsedGeminiError {
  status: number;
  rawMessage: string;
  isTransient: boolean;
  userMessage: string;
}

/**
 * Extracts HTTP status and readable error message from @google/genai SDK errors,
 * which frequently embed a JSON payload inside Error.message.
 */
export function parseGeminiError(err: unknown): ParsedGeminiError {
  let rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '未知模型调用错误';
  let status = 500;
  let apiStatus = '';

  const maybeObj = err as { status?: number; code?: number; message?: string } | null;
  if (maybeObj && typeof maybeObj === 'object') {
    if (typeof maybeObj.status === 'number') status = maybeObj.status;
    else if (typeof maybeObj.code === 'number') status = maybeObj.code;
  }

  // @google/genai errors often wrap JSON inside err.message
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { code?: number; message?: string; status?: string };
        code?: number;
        message?: string;
        status?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') status = inner.code;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        rawMessage = inner.message.trim();
      }
      if (typeof inner.status === 'string') apiStatus = inner.status;
    } catch {
      // keep rawMessage
    }
  }

  const lower = `${rawMessage} ${apiStatus}`.toLowerCase();
  if (status === 500 && (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand'))) {
    status = 503;
  } else if (status === 500 && (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota'))) {
    status = 429;
  } else if (status === 500 && (lower.includes('api_key_invalid') || lower.includes('permission_denied'))) {
    status = 403;
  }

  const isTransient =
    status === 503 ||
    status === 429 ||
    status === 502 ||
    status === 504 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('temporarily') ||
    lower.includes('timeout') ||
    lower.includes('econnreset');

  let userMessage = rawMessage;
  if (status === 503 || lower.includes('high demand') || lower.includes('unavailable')) {
    userMessage =
      'AI 模型当前处于瞬时访问高峰（503 服务繁忙），已自动重试后仍未成功，请等待几秒后点击重试。';
  } else if (status === 429 || lower.includes('resource_exhausted')) {
    userMessage =
      'AI 模型请求频率或配额暂时受限（429），请稍等片刻后再试，或检查 Settings > Secrets 中的 API Key 配额。';
  } else if (status === 401 || status === 403 || lower.includes('api_key_invalid')) {
    userMessage =
      'Gemini API Key 无效或权限不足，请在 AI Studio 右侧 Settings > Secrets 面板检查配置。';
  } else if (status === 404 || lower.includes('not_found')) {
    userMessage = '请求的模型名称当前不可用（404），请稍后重试或切换模型配置。';
  }

  return {
    status,
    rawMessage,
    isTransient,
    userMessage,
  };
}

export async function runWithBackoff<T>(
  fn: (attempt: number) => Promise<T>,
  options?: {
    maxAttempts?: number;
    baseDelayMs?: number;
    sleep?: (ms: number) => Promise<void>;
    shouldRetry?: (err: unknown) => boolean;
  }
): Promise<T> {
  const maxAttempts = Math.max(1, options?.maxAttempts ?? 3);
  const baseDelayMs = Math.max(0, options?.baseDelayMs ?? 800);
  const sleep =
    options?.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const shouldRetry =
    options?.shouldRetry ?? ((err: unknown) => parseGeminiError(err).isTransient);

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !shouldRetry(err)) {
        throw err;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      if (delay > 0) {
        await sleep(delay);
      }
    }
  }
  throw lastError;
}
