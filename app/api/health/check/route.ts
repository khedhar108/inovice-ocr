import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export async function POST(req: NextRequest) {
    try {
        const { providerId, apiKey } = await req.json();

        if (!providerId || !apiKey) {
            return NextResponse.json({ valid: false, message: "Missing provider or key" }, { status: 400 });
        }

        let isValid = false;
        let message = "";
        const start = Date.now();

        if (providerId === "gemini") {
            // Gemini Check (list models)
            try {
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
                if (response.ok) {
                    isValid = true;
                } else {
                    message = `Gemini Error: ${response.statusText}`;
                }
            } catch (e) {
                message = (e as Error).message;
            }
        } else if (providerId === "groq") {
            // Groq Check (list models)
            try {
                const client = new OpenAI({
                    apiKey: apiKey,
                    baseURL: "https://api.groq.com/openai/v1",
                });
                await client.models.list();
                isValid = true;
            } catch (e) {
                message = (e as Error).message;
            }
        } else if (providerId === "glm-ocr") {
            // Z.AI Check (Chat completion as simple ping)
            try {
                const client = new OpenAI({
                    apiKey: apiKey,
                    baseURL: "https://open.bigmodel.cn/api/paas/v4/",
                });
                // Minimal call
                await client.chat.completions.create({
                    model: "glm-4-flash", // lightweight model for check
                    messages: [{ role: "user", content: "ping" }],
                    max_tokens: 1
                });
                isValid = true;
            } catch (e) {
                message = (e as Error).message;
            }
        }

        return NextResponse.json({
            valid: isValid,
            message,
            latency: Date.now() - start
        });

    } catch (error) {
        return NextResponse.json({ valid: false, message: "Internal Error" }, { status: 500 });
    }
}
