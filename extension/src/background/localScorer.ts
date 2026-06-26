import { VerdictState } from '../shared/types';
import { extractFeatures, FeatureVector } from './featureExtractor';

export interface LocalScoreResult {
  score: number; // 0.0 to 1.0
  verdict: VerdictState;
  reasons: string[];
  features?: FeatureVector;
}

export function scoreUrlLocally(rawUrl: string): LocalScoreResult {
  let score = 0;
  const reasons: string[] = [];
  
  // 1. Extract Features
  const features = extractFeatures(rawUrl);

  // Fallback for unparseable URLs
  if (features.hostnameLength === 0 && rawUrl.length > 0) {
    score = 0.5;
    reasons.push('Unparseable URL structure');
  } else {
    if (features.hasSuspiciousTld) {
      score += 0.3;
      reasons.push('Suspicious TLD');
    }
    if (features.isIpv4 || features.isIpv6) {
      score += 0.4;
      reasons.push('Uses IP address instead of domain');
    }
    if (features.hasHexEncoding) {
      score += 0.4;
      reasons.push('Hex encoded hostname');
    }
    if (features.isPunycode) {
      score += 0.35;
      reasons.push('Contains Punycode (possible homograph)');
    }
    if (features.hasMixedScript) {
      score += 0.5;
      reasons.push('Mixed-script Unicode (homoglyph indicator)');
    }
    if (features.subdomainDepth > 3 && !features.isIpv4 && !features.isIpv6) {
      score += 0.15;
      reasons.push(`Deep subdomain structure (${features.subdomainDepth} levels)`);
    }
    if (features.suspiciousKeywordCount > 0) {
      const weight = Math.min(features.suspiciousKeywordCount * 0.15, 0.4);
      score += weight;
      reasons.push(`Contains suspicious keywords (${features.suspiciousKeywordCount})`);
    }
    if (features.urlLength > 150) {
      score += 0.1;
      reasons.push('Excessively long URL');
    }
    if (features.hostnameLength > 40) {
      score += 0.1;
      reasons.push('Unusually long hostname');
    }
    if (features.digitRatio > 0.3) {
      score += 0.2;
      reasons.push('High number of digits in hostname');
    }
    if (features.hyphenCount >= 3) {
      score += 0.15;
      reasons.push('Multiple hyphens in hostname');
    }
    if (features.entropy > 4.5) {
      score += 0.2;
      reasons.push('High entropy hostname (possible DGA)');
    }
    if (features.encodedCharCount > 6) {
      score += 0.15;
      reasons.push('Excessive URL encoding');
    }
    if (features.repeatedSeparators) {
      score += 0.2;
      reasons.push('Repeated separators (// or @@)');
    }
    if (features.hasSuspiciousPort) {
      score += 0.2;
      reasons.push('Suspicious non-standard port');
    }
    if (features.hasRedirectParameter) {
      score += 0.1;
      reasons.push('Contains open redirect parameter');
    }
  }

  score = Math.min(score, 1.0);

  let verdict: VerdictState;
  if (score <= 0.20) verdict = VerdictState.SAFE;
  else if (score <= 0.40) verdict = VerdictState.LOW_RISK;
  else if (score <= 0.65) verdict = VerdictState.CHECKING;
  else verdict = VerdictState.SUSPICIOUS;

  return { score, verdict, reasons, features };
}
