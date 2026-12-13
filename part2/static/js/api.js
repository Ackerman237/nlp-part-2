function getApiBase() {
  if (typeof window !== "undefined" && typeof window.NLP_API_BASE === "string") {
    return window.NLP_API_BASE.trim().replace(/\/+$/, "");
  }
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="nlp-api-base"]')?.getAttribute("content");
    if (meta && meta.trim()) return meta.trim().replace(/\/+$/, "");
  }
  return "";
}

export class ApiError extends Error {
  constructor(message, { code = "INTERNAL", status = 500, retryAfterMs = 1000 } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

async function requestJson(url, options = {}) {
  const fullUrl = url.startsWith("http") ? url : `${getApiBase()}${url}`;
  let res;
  try {
    res = await fetch(fullUrl, options);
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ApiError("Gagal memproses. Coba lagi.", { code: "NETWORK", status: 0 });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.message || "Gagal memproses. Coba lagi.", {
      code: data?.error?.code || "INTERNAL",
      status: res.status,
      retryAfterMs: data?.error?.retry_after_ms || 1000,
    });
  }
  return data;
}

export function fetchModels() {
  return requestJson("/api/models");
}

export function predictComment(text, model, signal) {
  return requestJson("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, model }),
    signal,
  });
}

export function explainComment(text, model, maxWords, signal) {
  return requestJson("/api/explain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, model, max_words: maxWords }),
    signal,
  });
}
