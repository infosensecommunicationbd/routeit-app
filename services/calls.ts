/*
 * Audit — Voice calls client
 *   Wraps the /calls/* REST endpoints + provides a thin WebRTC helper that
 *   uses the REST signaling mailbox (poll every 1s) for offer/answer/ICE
 *   exchange. A production deployment should swap the poll for a websocket.
 */

import { getAuthSession } from './auth';
import { fetchWithDiagnostics, parseApiEnvelope } from './http';

const API_BASE_URL = (import.meta.env.VITE_ROUTEIT_API_BASE_URL || 'http://routeit-api.test/api').replace(/\/+$/, '');

export type CallStatus = 'initiated' | 'ringing' | 'accepted' | 'declined' | 'ended' | 'missed' | 'failed';
export type CallRole = 'owner' | 'admin' | 'operations' | 'driver' | 'customer';

export interface CallSession {
  id: number;
  status: CallStatus;
  caller_user_id: number;
  caller_name: string | null;
  caller_role: CallRole;
  callee_user_id: number;
  callee_name: string | null;
  callee_role: CallRole;
  started_at: string | null;
  answered_at: string | null;
  ended_at: string | null;
  duration_seconds: number;
}

export type SignalType = 'offer' | 'answer' | 'ice-candidate' | 'hangup';
export interface SignalMessage {
  from_user_id: number;
  type: SignalType;
  payload: Record<string, unknown>;
  created_at: string;
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const session = getAuthSession();
  if (!session?.token) throw new Error('Not authenticated');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${session.token}`,
    ...extra,
  };
  if (session.tenant?.domain) headers['X-Tenant-Domain'] = session.tenant.domain;
  return headers;
}

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<T> {
  const headers = authHeaders(body ? { 'Content-Type': 'application/json' } : {});
  const response = await fetchWithDiagnostics(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }, { label: `calls ${method.toLowerCase()} ${path}` });
  const payload = await parseApiEnvelope<T>(response);
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data;
}

// ─────────────────────────── REST endpoints ───────────────────────────

export async function initiateCall(calleeUserId: number, callerRole: CallRole, calleeRole: CallRole): Promise<CallSession> {
  const data = await request<{ call: CallSession }>('POST', '/calls', {
    callee_user_id: calleeUserId,
    caller_role: callerRole,
    callee_role: calleeRole,
  });
  return data.call;
}

export async function fetchPendingCalls(): Promise<CallSession[]> {
  const data = await request<{ calls: CallSession[] }>('GET', '/calls/pending');
  return data.calls;
}

export async function fetchCall(callId: number): Promise<CallSession> {
  const data = await request<{ call: CallSession }>('GET', `/calls/${callId}`);
  return data.call;
}

export async function acceptCall(callId: number): Promise<CallSession> {
  const data = await request<{ call: CallSession }>('POST', `/calls/${callId}/accept`, {});
  return data.call;
}

export async function declineCall(callId: number): Promise<CallSession> {
  const data = await request<{ call: CallSession }>('POST', `/calls/${callId}/decline`, {});
  return data.call;
}

export async function endCall(callId: number): Promise<CallSession> {
  const data = await request<{ call: CallSession }>('POST', `/calls/${callId}/end`, {});
  return data.call;
}

export async function postSignal(callId: number, type: SignalType, payload: Record<string, unknown>): Promise<void> {
  await request('POST', `/calls/${callId}/signal`, { type, payload });
}

export interface SignalPollResponse {
  messages: SignalMessage[];
  status: CallStatus;
  polled_at: string;
}

export async function pollSignals(callId: number, since: string | null): Promise<SignalPollResponse> {
  const qs = since ? `?since=${encodeURIComponent(since)}` : '';
  return request<SignalPollResponse>('GET', `/calls/${callId}/signals${qs}`);
}

export async function fetchCallHistory(scope: 'mine' | 'all' = 'mine'): Promise<CallSession[]> {
  const data = await request<{ calls: CallSession[] }>('GET', `/calls/history?scope=${scope}`);
  return data.calls;
}

// ─────────────────────────── WebRTC helper ───────────────────────────

/**
 * Thin wrapper around RTCPeerConnection that forwards offer/answer/ICE via
 * the REST signaling mailbox. Call `start` once the call session has moved to
 * status "accepted". Either side can call `hangUp` to tear down.
 */
export class WebRTCCall {
  private pc: RTCPeerConnection;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream = new MediaStream();
  private pollHandle: number | null = null;
  private lastSignalAt: string | null = null;
  private isCaller: boolean;
  private callId: number;

  onRemoteStream?: (stream: MediaStream) => void;
  onError?: (error: Error) => void;
  onPeerHangup?: () => void;

  constructor(callId: number, isCaller: boolean) {
    this.callId = callId;
    this.isCaller = isCaller;
    this.pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    this.pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => this.remoteStream.addTrack(track));
      this.onRemoteStream?.(this.remoteStream);
    };

    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        void postSignal(this.callId, 'ice-candidate', { candidate: event.candidate.toJSON() })
          .catch((err) => this.onError?.(err instanceof Error ? err : new Error('Signal failed')));
      }
    };
  }

  async start(): Promise<void> {
    this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    this.localStream.getTracks().forEach((track) => this.pc.addTrack(track, this.localStream!));

    this.startPolling();

    if (this.isCaller) {
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      await postSignal(this.callId, 'offer', { sdp: offer.sdp, type: offer.type });
    }
  }

  getRemoteStream(): MediaStream {
    return this.remoteStream;
  }

  async hangUp(): Promise<void> {
    this.stopPolling();
    try {
      await postSignal(this.callId, 'hangup', {});
    } catch {
      /* best effort */
    }
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.pc.close();
  }

  private startPolling(): void {
    const tick = async () => {
      try {
        const { messages } = await pollSignals(this.callId, this.lastSignalAt);
        for (const msg of messages) {
          this.lastSignalAt = msg.created_at;
          await this.handleSignal(msg);
        }
      } catch (err) {
        this.onError?.(err instanceof Error ? err : new Error('Poll failed'));
      }
    };
    this.pollHandle = window.setInterval(() => { void tick(); }, 1000);
    void tick();
  }

  private stopPolling(): void {
    if (this.pollHandle !== null) {
      window.clearInterval(this.pollHandle);
      this.pollHandle = null;
    }
  }

  private async handleSignal(msg: SignalMessage): Promise<void> {
    if (msg.type === 'offer' && !this.isCaller) {
      await this.pc.setRemoteDescription({ type: 'offer', sdp: String(msg.payload.sdp ?? '') });
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await postSignal(this.callId, 'answer', { sdp: answer.sdp, type: answer.type });
    } else if (msg.type === 'answer' && this.isCaller) {
      await this.pc.setRemoteDescription({ type: 'answer', sdp: String(msg.payload.sdp ?? '') });
    } else if (msg.type === 'ice-candidate') {
      const candidate = msg.payload.candidate as RTCIceCandidateInit | undefined;
      if (candidate) {
        try {
          await this.pc.addIceCandidate(candidate);
        } catch (err) {
          this.onError?.(err instanceof Error ? err : new Error('ICE candidate failed'));
        }
      }
    } else if (msg.type === 'hangup') {
      this.onPeerHangup?.();
      this.stopPolling();
    }
  }
}
