export enum VerdictState {
  SAFE = "SAFE",
  LOW_RISK = "LOW_RISK",
  CHECKING = "CHECKING",
  SUSPICIOUS = "SUSPICIOUS",
  MALICIOUS = "MALICIOUS",
  UNKNOWN = "UNKNOWN",
  ERROR = "ERROR"
}

export interface Explanations {
  human: string[];
  technical: string[];
}

export interface Diagnostics {
  latency_ms: number;
  feature_vector: number[];
  shap_values: number[];
}

export interface TimelineEvent {
  stage: string;
  url?: string;
  reason?: string;
}

export interface LinkVerdict {
  url: string;
  state: VerdictState;
  score?: number;
  confidence?: number;
  message?: string;
  expiresAt?: number;
  explanations?: Explanations;
  diagnostics?: Diagnostics;
  timeline?: TimelineEvent[];
}

export interface ExtractedLink {
  rawHref: string;
  normalizedUrl: string;
}
