const EXPLAIN_STORAGE_KEY = "nlp_part2_explain_mode";

function loadExplainMode() {
  try {
    const saved = localStorage.getItem(EXPLAIN_STORAGE_KEY);
    if (saved === "cepat" || saved === "lengkap") {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function saveExplainMode(mode) {
  try {
    if (mode === "mati") localStorage.removeItem(EXPLAIN_STORAGE_KEY);
    else localStorage.setItem(EXPLAIN_STORAGE_KEY, mode);
  } catch {
    // Ignore storage access errors
  }
}

export const store = {
  model: "indobert",
  explainMode: loadExplainMode() || "cepat",
  hasSavedExplainMode: Boolean(loadExplainMode()),
  device: "cpu",
  threshold: 0.60,
  explainLimits: { cepat: 20, lengkap: 40 },
  models: {
    indobert: { ready: true, kind: "Transformer", size_mb: 0 },
    bilstm: { ready: true, kind: "LSTM dua arah", size_mb: 0 },
  },
  turns: [],
  pending: null,
  examples: null,
  metrics: null,
};
