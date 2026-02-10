"use client";

import { useState } from "react";
import { Settings, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
    SheetFooter,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { useSettings } from "@/lib/settings-context";
import { Switch } from "@/components/ui/switch";

// Feature Flag: If false, users cannot configure their own API keys
const ENABLE_CUSTOM_API_KEYS = process.env.NEXT_PUBLIC_ENABLE_CUSTOM_API_KEYS === "true";

interface GlobalSettingsProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

export function GlobalSettings({ open, onOpenChange }: GlobalSettingsProps) {
    const {
        providers,
        updateProviderKey,
        setProviderStatus,
        activeOcrProvider,
        setActiveOcrProvider,
        activeExtractionProvider,
        setActiveExtractionProvider
    } = useSettings();

    const [checking, setChecking] = useState<string | null>(null);

    // If custom API keys are disabled, don't render the settings button at all
    if (!ENABLE_CUSTOM_API_KEYS) {
        return null; // Hide the settings icon completely
    }

    const checkHealth = async (providerId: string) => {
        const apiKey = providers[providerId].apiKey;
        if (!apiKey) return;

        setChecking(providerId);
        try {
            const res = await fetch("/api/health/check", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ providerId, apiKey }),
            });
            const data = await res.json();
            setProviderStatus(providerId, data.valid);
        } catch (e) {
            setProviderStatus(providerId, false);
        } finally {
            setChecking(null);
        }
    };

    const apiKeyUrls: Record<string, string> = {
        gemini: "https://aistudio.google.com/app/apikey",
        groq: "https://console.groq.com/keys",
        "glm-ocr": "https://open.bigmodel.cn/usercenter/apikeys",
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                    <Settings className="h-5 w-5" />
                    {!Object.values(providers).some(p => p.isValid) && (
                        <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500" />
                    )}
                </Button>
            </SheetTrigger>
            <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
                <SheetHeader>
                    <SheetTitle>Global Settings</SheetTitle>
                    <SheetDescription>
                        Configure your AI providers. Keys are stored locally in your browser.
                    </SheetDescription>
                </SheetHeader>

                <div className="py-6 px-4">
                    <Accordion type="single" collapsible className="w-full">
                        {Object.values(providers).map((provider) => (
                            <AccordionItem key={provider.id} value={provider.id}>
                                <AccordionTrigger>
                                    <div className="flex items-center gap-3">
                                        <span className={provider.isValid ? "text-green-600" : "text-muted-foreground"}>
                                            {provider.name}
                                        </span>
                                        {provider.isValid && <Badge variant="outline" className="text-xs border-green-200 text-green-700 bg-green-50">Ready</Badge>}
                                        {!provider.isValid && provider.apiKey && <Badge variant="outline" className="text-xs border-red-200 text-red-700 bg-red-50">Check Needed</Badge>}
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="space-y-4 pt-2 px-1">
                                    <div className="flex flex-col sm:flex-row gap-3 items-end">
                                        <div className="grid w-full gap-1.5 flex-1">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor={`key-${provider.id}`} className="text-sm font-medium">API Key</Label>
                                                <a href={apiKeyUrls[provider.id]} target="_blank" className="text-xs text-primary hover:underline">Get Key</a>
                                            </div>
                                            <Input
                                                id={`key-${provider.id}`}
                                                type="password"
                                                value={provider.apiKey}
                                                onChange={(e) => updateProviderKey(provider.id, e.target.value)}
                                                placeholder={`Enter ${provider.name} Key`}
                                                className="h-9"
                                            />
                                        </div>
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => checkHealth(provider.id)}
                                            disabled={!provider.apiKey || checking === provider.id}
                                            className="w-full sm:w-auto h-9"
                                        >
                                            {checking === provider.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}
                                        </Button>
                                    </div>

                                    {/* ROLE ASSIGNMENT */}
                                    {provider.isValid && (
                                        <div className="rounded-lg border p-3 grid gap-4 bg-muted/20">
                                            <h4 className="text-sm font-medium">Active Roles</h4>

                                            {/* OCR TOGGLE */}
                                            {provider.capabilities.ocr && (
                                                <div className="flex items-center justify-between">
                                                    <div className="space-y-0.5">
                                                        <Label className="text-xs">Use for OCR (Scanning)</Label>
                                                        <p className="text-[10px] text-muted-foreground">Extract raw text from images.</p>
                                                    </div>
                                                    <Switch
                                                        checked={activeOcrProvider === provider.id}
                                                        onCheckedChange={(checked) => {
                                                            if (checked) setActiveOcrProvider(provider.id);
                                                        }}
                                                    />
                                                </div>
                                            )}

                                            {/* EXTRACTION TOGGLE */}
                                            {provider.capabilities.extraction && (
                                                <div className="flex items-center justify-between">
                                                    <div className="space-y-0.5">
                                                        <Label className="text-xs">Use for Extraction</Label>
                                                        <p className="text-[10px] text-muted-foreground">Convert text to structured JSON.</p>
                                                    </div>
                                                    <Switch
                                                        checked={activeExtractionProvider === provider.id}
                                                        onCheckedChange={(checked) => {
                                                            if (checked) setActiveExtractionProvider(provider.id);
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </div>

                <SheetFooter>
                    <div className="text-xs text-muted-foreground w-full text-center">
                        Settings are automatically saved to your browser.
                    </div>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
