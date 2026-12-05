# Calls (WebRTC)

> Module: `shared` · Source: [views/tenant/calls/CallModal.tsx](../../../views/tenant/calls/CallModal.tsx) · Embedded components, no route · Documented from current code

## Route(s)
- _None._ These are embedded components, not routed pages.
  - [IncomingCallListener](../../../views/tenant/calls/IncomingCallListener.tsx) is mounted once inside the driver shell, [views/tenant/driver/layout/DriverDashboardLayout.tsx](../../../views/tenant/driver/layout/DriverDashboardLayout.tsx) (line 319), so it runs on every driver subdomain route.
  - [CallModal](../../../views/tenant/calls/CallModal.tsx) is mounted on demand by whichever surface holds an active session: by `IncomingCallListener` (callee side) and by [CallDriverButton](../../../views/dashboard/calls/CallDriverButton.tsx) (caller side, used in the merchant/ops drivers UI).

## Purpose
A shared in-app voice-calling surface used across the merchant, ops, and driver apps. The merchant/ops side initiates a call to a driver via a "Call" button; the driver side listens for incoming calls and answers them in-app — no `tel:` hand-off to the phone dialer. Once a session is accepted, both sides mount the same `CallModal`, which drives a `WebRTCCall` helper to establish a peer-to-peer audio leg.

There is no full-page "Calls" view; the feature is composed entirely of two embeddable components plus the `services/calls` client.

## Layout & on-screen sections
Two distinct overlays, both fixed full-screen at `z-[90]` with a blurred black backdrop and a centered 360px white card:

- **Incoming-call sheet** (`IncomingCallListener`, callee side): "Incoming call" eyebrow, the caller's name (`caller_name`), and their role (`caller_role`) below. Two buttons — **Decline** (rose) and **Accept** (emerald). Only shown while a call is ringing and not yet accepted.
- **Call modal** (`CallModal`, both sides once connected): a circular phone-icon avatar, the counterpart's name, and a status line that swaps between `Connecting…`, a live `MM:SS` timer (once `connected`), an error string, or `Call ended`. A single rose **End call** pill button at the bottom. A hidden `<audio autoPlay>` element holds the remote stream.

## Components used
- [CallModal](../../../views/tenant/calls/CallModal.tsx) — the live-call card; instantiates `WebRTCCall`, wires `onRemoteStream` / `onPeerHangup` / `onError`, runs the elapsed-time timer, and handles hang-up.
- [IncomingCallListener](../../../views/tenant/calls/IncomingCallListener.tsx) — polls for ringing calls, renders the accept/decline sheet, and mounts `CallModal` with `isCaller={false}` after accept.
- [CallDriverButton](../../../views/dashboard/calls/CallDriverButton.tsx) — caller-side trigger (lives under `views/dashboard/calls`, not this folder); calls `initiateCall(...)` then mounts `CallModal` with `isCaller`.
- No shared layout primitives (DataTable, MapContainer, EmptyState, InlineLoader) are used — these are bespoke modal cards. Text is localized via `useTranslator` from [services/i18n](../../../services/i18n.ts).

## Data & API
All endpoints come from [services/calls.ts](../../../services/calls.ts). Requests go to `${VITE_ROUTEIT_API_BASE_URL}` (default `http://routeit-api.test/api`), with `Authorization: Bearer <token>` and `X-Tenant-Domain` headers, through the shared `fetchWithDiagnostics` / `parseApiEnvelope` http layer. Responses are unwrapped from the standard `{ success, data, message }` envelope.

| Function | Method + path | Used by |
| --- | --- | --- |
| `initiateCall(calleeUserId, callerRole, calleeRole)` | `POST /calls` | `CallDriverButton` (caller starts a call) |
| `fetchPendingCalls()` | `GET /calls/pending` | `IncomingCallListener` poll |
| `acceptCall(callId)` | `POST /calls/{id}/accept` | accept button |
| `declineCall(callId)` | `POST /calls/{id}/decline` | decline button |
| `endCall(callId)` | `POST /calls/{id}/end` | `CallModal` hang-up / peer hangup |
| `postSignal(callId, type, payload)` | `POST /calls/{id}/signal` | WebRTC offer/answer/ICE/hangup |
| `pollSignals(callId, since)` | `GET /calls/{id}/signals?since=...` | WebRTC signaling mailbox poll |
| `fetchCall(callId)` | `GET /calls/{id}` | (exported, not used by these components) |
| `fetchCallHistory(scope)` | `GET /calls/history?scope=mine\|all` | (exported, not used by these components) |

**Polling cadence:**
- `IncomingCallListener` polls `GET /calls/pending` every **5000 ms** (`POLL_INTERVAL_MS`), runs an immediate tick on mount, and skips picking up a new call while one is already `incoming` or `accepted`.
- `WebRTCCall` polls the signaling mailbox `GET /calls/{id}/signals` every **1000 ms** (with an immediate first tick), advancing `lastSignalAt` from each message's `created_at`.

This is **live API** code, not mock data. The signaling is REST-over-poll; the service comment notes a production deployment should swap the 1s poll for a websocket.

## State & interactions
- **`CallModal`** state: `status` (`'connecting' | 'connected' | 'error' | 'ended'`), `error` string, `elapsedSeconds`. Refs hold the `<audio>` element and the `WebRTCCall` instance.
  - On mount it constructs `new WebRTCCall(session.id, isCaller)` and calls `start()`. The caller (`isCaller`) creates and posts the SDP offer; the callee answers when the offer arrives via the mailbox.
  - `onRemoteStream` attaches the remote `MediaStream` to the audio element, plays it (swallowing autoplay-gesture errors), and flips status to `connected`.
  - Once `connected`, a 1s interval increments the call timer, rendered as `MM:SS`.
  - `onPeerHangup` sets status `ended`, fires `endCall`, and auto-closes after 1200 ms.
  - **End call** button → `handleHangUp`: `WebRTCCall.hangUp()` (posts a `hangup` signal, stops local tracks, closes the peer connection), then `endCall`, then `onClose`.
- **`IncomingCallListener`** state: `incoming`, `accepted` (both `CallSession | null`), and `handling` (guards double-clicks). Accept → `acceptCall` returns the updated session, clears `incoming`, sets `accepted` (which mounts `CallModal`, `isCaller=false`). Decline → `declineCall`, clears `incoming`. `onClose` from the modal clears `accepted`.
- **`CallDriverButton`** state: `session`, `starting`, `error`. Click → `initiateCall(driverUserId, 'operations', 'driver')`; the returned session mounts `CallModal` with `isCaller`. The button is disabled when there is no `driverUserId` or while `starting`.
- The counterpart name shown in the modal is `callee_name` for the caller and `caller_name` for the callee, defaulting to `-`.

No filters, view-mode toggles, bulk actions, edit-mode, or deep-links — these are single-purpose modal flows.

## Dialogs & modals
- **Incoming-call sheet** — rendered inline by `IncomingCallListener` while a call is ringing; resolves to accept/decline.
- **CallModal** — the active-call dialog; the only modal launched after accept/initiate. It is the same component on both legs, differentiated by the `isCaller` prop.

## Empty, loading & error states
- `IncomingCallListener` renders `null` when there is no incoming or accepted call (the common idle state); pending-call poll failures are silently swallowed and retried next tick.
- `CallModal` shows `Connecting…` until the remote stream arrives, then the live timer. `WebRTCCall` errors (`start` failure, poll failure, ICE failure, signal-post failure) set status `error` and display the error message (falling back to `common.error`); peer hang-up shows `Call ended` then auto-closes.
- `CallDriverButton` shows `Calling…` while starting and renders a small rose error line if `initiateCall` throws.

## File map
The `views/tenant/calls` folder contains only two files:
- [CallModal.tsx](../../../views/tenant/calls/CallModal.tsx) — active-call card + `WebRTCCall` wiring.
- [IncomingCallListener.tsx](../../../views/tenant/calls/IncomingCallListener.tsx) — pending-call poller + accept/decline sheet, mounts `CallModal`.

Related, but outside this folder:
- [views/dashboard/calls/CallDriverButton.tsx](../../../views/dashboard/calls/CallDriverButton.tsx) — caller-side trigger button.
- [services/calls.ts](../../../services/calls.ts) — REST client + `WebRTCCall` helper.
- i18n keys `driver.call.*` (`incoming`, `accept`, `decline`, `end`, `connecting`, `ended`) in [i18n/driverDictionary.ts](../../../i18n/driverDictionary.ts).

## Notes
- **WebRTC config**: a single STUN server (`stun:stun.l.google.com:19302`), audio-only (`getUserMedia({ audio: true, video: false })`). No TURN server is configured, so calls behind symmetric NAT may fail to connect.
- **Signaling is REST polling**, not websockets — the offer/answer/ICE/hangup mailbox is polled at 1s by each peer. The service file flags swapping this for a websocket as a production follow-up.
- `fetchCall`, `fetchCallHistory` (with `scope=mine|all`) are exported from `services/calls` but **not yet wired** to any UI in this folder — there is no call-history view rendered here.
- `IncomingCallListener` only pulls the **first** pending call (`pending[0]`) and ignores further ringing calls while one is being handled; there is no queue UI.
- The autoplay `.play()` call swallows rejections — on browsers that block autoplay without a user gesture, remote audio may require an interaction to start, though the accept button click typically satisfies that.
