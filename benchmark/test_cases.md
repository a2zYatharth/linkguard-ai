# Benchmark Test Cases & Categorization

When designing a production-grade dataset, aim to cover the following distinct categories. This ensures the model generalizes well and doesn't just memorize specific TLDs.

## 1. Phishing / Login Spoof URLs
**Pattern:** Deceptive paths, suspicious TLDs (`.xyz`, `.top`), and high use of keywords (`secure`, `auth`).
- **Expected True Positive:** `http://update-secure-auth.bank.xyz/login`
- **Why it matters:** Phishing accounts for the majority of modern credential theft.

## 2. Brand Impersonation / Typosquatting
**Pattern:** Brand names hidden in subdomains, or Levenshtein distance 1 typos.
- **Expected True Positive:** `http://microsoft.com.login-update.com/` (Brand in Subdomain)
- **Expected True Positive:** `https://www.netflixx.com/` (Typosquatting)
- **Why it matters:** Fools even tech-savvy users who only glance at the address bar.

## 3. Shortened / Redirected Evasion
**Pattern:** Benign shortener services masking malicious endpoints.
- **Expected True Positive:** `https://bit.ly/randomstring` -> redirects to `http://phish.com`
- **Why it matters:** Circumvents basic text-matching and requires dynamic resolution.

## 4. IP-Host Malware Delivery
**Pattern:** Raw IP addresses instead of domains, often port numbers appended.
- **Expected True Positive:** `http://192.168.10.15:8080/payload.exe`
- **Why it matters:** Classic delivery mechanism for Trojans and Ransomware identified by URLhaus.

## 5. "Hard" Benign (False Positive Evasion)
**Pattern:** Links that contain keywords or brands but are entirely safe.
- **Expected True Negative:** `https://github.com/microsoft/vscode`
- **Expected True Negative:** `https://my-paypal-donation-blog.wordpress.com/`
- **Why it matters:** Over-blocking annoys users. A good model must learn the context of a word, not just its presence.
