// extension/src/background/featureExtractor.ts

const SUSPICIOUS_KEYWORDS = [
  'login', 'secure', 'verify', 'account', 'update', 'banking', 'confirm', 'password', 'auth', 'signin', 'support', 'wallet', 'admin'
];

const SUSPICIOUS_TLDS = new Set([
  'xyz', 'top', 'tk', 'ml', 'ga', 'cf', 'gq', 'pw', 'cc', 'ru', 'su', 'buzz', 'info', 'zip'
]);

const REDIRECT_PARAMS = ['url', 'redirect', 'next', 'return', 'goto', 'out'];

export interface FeatureVector {
  urlLength: number;
  hostnameLength: number;
  pathLength: number;
  queryLength: number;
  hasFragment: boolean;
  subdomainDepth: number;
  hyphenCount: number;
  dotCount: number;
  digitRatio: number;
  specialCharRatio: number;
  entropy: number;
  encodedCharCount: number;
  isIpv4: boolean;
  isIpv6: boolean;
  isPunycode: boolean;
  hasSuspiciousTld: boolean;
  suspiciousKeywordCount: number;
  hasSuspiciousPort: boolean;
  hasMixedScript: boolean;
  hasHexEncoding: boolean;
  repeatedSeparators: boolean;
  hasRedirectParameter: boolean;
}

export function getEntropy(str: string): number {
  if (!str) return 0;
  const map: Record<string, number> = {};
  for (let i = 0; i < str.length; i++) {
    map[str[i]] = (map[str[i]] || 0) + 1;
  }
  let entropy = 0;
  for (const key in map) {
    const p = map[key] / str.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function extractFeatures(rawUrl: string): FeatureVector {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    // Return empty/worst-case vector if unparseable
    return createEmptyVector(rawUrl.length);
  }

  const hostname = url.hostname;
  const parts = hostname.split('.');
  
  const digitCount = (hostname.match(/\d/g) || []).length;
  const specialCharCount = (rawUrl.match(/[^a-zA-Z0-9\.\-\:\/\?\=\&]/g) || []).length;
  
  let keywordHits = 0;
  const urlLower = rawUrl.toLowerCase();
  for (const kw of SUSPICIOUS_KEYWORDS) {
    if (urlLower.includes(kw)) keywordHits++;
  }
  
  let hasRedirectParameter = false;
  for (const param of REDIRECT_PARAMS) {
    if (url.searchParams.has(param)) {
      hasRedirectParameter = true;
      break;
    }
  }

  const ipv4Regex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
  const ipv6Regex = /^\[?[0-9a-fA-F:]+\]?$/;

  const tld = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';

  return {
    urlLength: rawUrl.length,
    hostnameLength: hostname.length,
    pathLength: url.pathname.length,
    queryLength: url.search.length,
    hasFragment: url.hash.length > 0,
    subdomainDepth: parts.length,
    hyphenCount: (hostname.match(/-/g) || []).length,
    dotCount: parts.length - 1,
    digitRatio: hostname.length > 0 ? digitCount / hostname.length : 0,
    specialCharRatio: rawUrl.length > 0 ? specialCharCount / rawUrl.length : 0,
    entropy: getEntropy(hostname),
    encodedCharCount: (rawUrl.match(/%/g) || []).length,
    isIpv4: ipv4Regex.test(hostname),
    isIpv6: ipv6Regex.test(hostname) && hostname.includes(':'),
    isPunycode: hostname.includes('xn--'),
    hasSuspiciousTld: SUSPICIOUS_TLDS.has(tld),
    suspiciousKeywordCount: keywordHits,
    hasSuspiciousPort: !!url.port && !['80', '443'].includes(url.port),
    hasMixedScript: /[a-zA-Z]/.test(hostname) && /[\u0400-\u04FF]/.test(hostname),
    hasHexEncoding: /0x[0-9a-fA-F]+/.test(hostname),
    repeatedSeparators: /\/{3,}/.test(rawUrl) || /@{2,}/.test(rawUrl),
    hasRedirectParameter
  };
}

function createEmptyVector(len: number): FeatureVector {
  return {
    urlLength: len, hostnameLength: 0, pathLength: 0, queryLength: 0, hasFragment: false,
    subdomainDepth: 0, hyphenCount: 0, dotCount: 0, digitRatio: 0, specialCharRatio: 0,
    entropy: 0, encodedCharCount: 0, isIpv4: false, isIpv6: false, isPunycode: false,
    hasSuspiciousTld: false, suspiciousKeywordCount: 0, hasSuspiciousPort: false,
    hasMixedScript: false, hasHexEncoding: false, repeatedSeparators: false, hasRedirectParameter: false
  };
}
