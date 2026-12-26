import "server-only";

import {
  request as nodeHttpRequest,
  type ClientRequest,
  type IncomingMessage,
  type RequestOptions,
} from "node:http";

import { readLivekitRuntimeConfig } from "@/lib/chat/livekit-config.server";

export type LivekitHealthSnapshot = {
  configured: boolean;
  signalingReachable: boolean;
};

export type LivekitHealthRequest = {
  hostname: "127.0.0.1";
  port: 7880;
  path: "/rtc?access_token=invalid";
  timeoutMs: number;
  maxBodyBytes: number;
};

export type LivekitHealthResponse = {
  status: number;
  body: string;
};

export type LivekitHealthRequestTransport = (
  input: LivekitHealthRequest,
) => Promise<LivekitHealthResponse>;

export type NodeHttpRequestFactory = (
  options: RequestOptions,
  callback: (response: IncomingMessage) => void,
) => ClientRequest;

export const LIVEKIT_HEALTH_TIMEOUT_MS = 2500;
export const LIVEKIT_HEALTH_MAX_BODY_BYTES = 4096;
export const LIVEKIT_HEALTH_WEBSOCKET_KEY =
  "MDEyMzQ1Njc4OWFiY2RlZg==";

export function isSignalingReachableHttpStatus(status: number): boolean {
  return status === 401;
}

function isInvalidTokenChallenge(body: string): boolean {
  return /invalid (authorization )?token|could not parse token/i.test(body);
}

export function nodeHttpLivekitHealthTransport(
  input: LivekitHealthRequest,
  requestFactory: NodeHttpRequestFactory = nodeHttpRequest,
): Promise<LivekitHealthResponse> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const rejectOnce = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const resolveOnce = (response: LivekitHealthResponse) => {
      if (settled) return;
      settled = true;
      resolve(response);
    };

    const request = requestFactory(
      {
        hostname: input.hostname,
        port: input.port,
        method: "GET",
        path: input.path,
        headers: {
          Connection: "Upgrade",
          Upgrade: "websocket",
          "Sec-WebSocket-Key": LIVEKIT_HEALTH_WEBSOCKET_KEY,
          "Sec-WebSocket-Version": "13",
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        let receivedBytes = 0;

        response.on("data", (chunk: Buffer | string) => {
          if (settled) return;
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          receivedBytes += buffer.length;
          if (receivedBytes > input.maxBodyBytes) {
            response.destroy();
            rejectOnce(new Error("livekit_health_body_too_large"));
            return;
          }
          chunks.push(buffer);
        });
        response.on("end", () => {
          resolveOnce({
            status: response.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
        response.on("error", () => {
          rejectOnce(new Error("livekit_health_response_error"));
        });
      },
    );

    request.setTimeout(input.timeoutMs, () => {
      request.destroy();
      rejectOnce(new Error("livekit_health_timeout"));
    });
    request.on("error", () => {
      rejectOnce(new Error("livekit_health_request_error"));
    });
    request.end();
  });
}

export async function probeLivekitHealth(
  transport: LivekitHealthRequestTransport =
    nodeHttpLivekitHealthTransport,
): Promise<LivekitHealthSnapshot> {
  const config = readLivekitRuntimeConfig();
  if (!config) {
    return { configured: false, signalingReachable: false };
  }

  try {
    const response = await transport({
      hostname: "127.0.0.1",
      port: 7880,
      path: "/rtc?access_token=invalid",
      timeoutMs: LIVEKIT_HEALTH_TIMEOUT_MS,
      maxBodyBytes: LIVEKIT_HEALTH_MAX_BODY_BYTES,
    });
    return {
      configured: true,
      signalingReachable:
        isSignalingReachableHttpStatus(response.status)
        && isInvalidTokenChallenge(response.body),
    };
  } catch {
    return {
      configured: true,
      signalingReachable: false,
    };
  }
}
