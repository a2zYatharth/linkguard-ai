import { scoreUrlLocally } from '../src/background/localScorer';
import { VerdictState } from '../src/shared/types';

describe('Stage 1 Local Scorer', () => {
  it('flags IP addresses as suspicious/checking', () => {
    const result = scoreUrlLocally('http://192.168.1.1/admin');
    expect(result.score).toBeGreaterThan(0.2);
    expect([VerdictState.CHECKING, VerdictState.LOW_RISK]).toContain(result.verdict);
    expect(result.reasons).toContainEqual(expect.stringContaining('IP address'));
  });

  it('flags known malicious keywords and TLDs', () => {
    const result = scoreUrlLocally('http://verify-secure-login.xyz/account');
    expect(result.verdict).toBe(VerdictState.SUSPICIOUS);
  });

  it('clears legitimate benign URLs as SAFE', () => {
    const result = scoreUrlLocally('https://en.wikipedia.org/wiki/Main_Page');
    expect(result.verdict).toBe(VerdictState.SAFE);
  });

  it('never emits MALICIOUS locally without intel', () => {
    // Even an extremely suspicious URL should cap at SUSPICIOUS locally
    const result = scoreUrlLocally('http://192.168.1.1.xn--bcher-kva.xyz/login-secure-account-verify-password-update-banking-auth-signin');
    expect(result.verdict).toBe(VerdictState.SUSPICIOUS);
  });
});
