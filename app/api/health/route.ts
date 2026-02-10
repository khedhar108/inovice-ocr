import { NextResponse } from "next/server";
import { listProviderStatuses } from "@/lib/providers/registry";

export async function GET() {
  try {
    const providers = listProviderStatuses();
    const allAvailable = providers.every((p) => p.available);

    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      providers,
      allProvidersAvailable: allAvailable,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Health check failed.";
    return NextResponse.json(
      {
        status: "error",
        timestamp: new Date().toISOString(),
        error: message,
      },
      { status: 500 },
    );
  }
}
