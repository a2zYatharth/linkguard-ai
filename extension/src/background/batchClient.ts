import { LinkVerdict, VerdictState } from '../shared/types';

// For local testing in Phase 1
const BACKEND_URL = "http://localhost:8000/api/v1/score_batch";

interface BackendResponse {
  verdicts: LinkVerdict[];
  metadata: any;
}

export async function fetchBackendVerdicts(urls: string[]): Promise<LinkVerdict[]> {
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ urls }),
      // Strict timeout prevents the extension from hanging if the local backend is dead
      signal: AbortSignal.timeout(3000) 
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data: BackendResponse = await response.json();
    return data.verdicts;
  } catch (error) {
    console.error("[LinkGuard BatchClient] Backend API failed:", error);
    
    // Graceful error fallback for the UI
    return urls.map(url => ({
      url,
      state: VerdictState.ERROR,
      message: "Backend unreachable"
    }));
  }
}
