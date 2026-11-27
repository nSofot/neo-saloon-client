
import { NextRequest, NextResponse } from "next/server";

const allowedOrigins = [
  "http://localhost:3001",
];

const corsHeaders = {
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Credentials": "true",
};

export function proxy(request: NextRequest) {

  const origin = request.headers.get("origin");

  const isAllowedOrigin =
    origin && allowedOrigins.includes(origin);

  // Handle preflight requests
  if (request.method === "OPTIONS") {

    const response = new NextResponse(null, {
      status: 204,
    });

    if (isAllowedOrigin) {
      response.headers.set(
        "Access-Control-Allow-Origin",
        origin
      );
    }

    Object.entries(corsHeaders).forEach(([key, value]) =>
      response.headers.set(key, value)
    );

    response.headers.set("Vary", "Origin");

    return response;
  }

  // Handle normal requests
  const response = NextResponse.next();

  if (isAllowedOrigin) {
    response.headers.set(
      "Access-Control-Allow-Origin",
      origin
    );
  }

  Object.entries(corsHeaders).forEach(([key, value]) =>
    response.headers.set(key, value)
  );

  response.headers.set("Vary", "Origin");

  return response;
}
