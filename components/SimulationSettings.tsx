import { useState, useEffect } from "react";
import { Settings, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
    SheetFooter,
    SheetClose,
} from "@/components/ui/sheet";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";

export interface SimulationConfig {
    ocrProvider: string;
    extractionProvider: string;
    apiKeys: {
        [key: string]: string;
    };
}

interface SimulationSettingsProps {
    config: SimulationConfig;
    onConfigChange: (config: SimulationConfig) => void;
    availableProviders: { id: string; name: string }[];
}

export function SimulationSettings({
    config,
    onConfigChange,
    availableProviders,
}: SimulationSettingsProps) {
    const [localConfig, setLocalConfig] = useState(config);
    const [open, setOpen] = useState(false);

    // Sync when prop changes
    useEffect(() => {
        setLocalConfig(config);
    }, [config, open]);

    const handleSave = () => {
        onConfigChange(localConfig);
        setOpen(false);
    };

    const updateApiKey = (providerId: string, value: string) => {
        setLocalConfig((prev) => ({
            ...prev,
            apiKeys: {
                ...prev.apiKeys,
                [providerId]: value,
            },
        }));
    };

    const apiKeyUrls: Record<string, string> = {
        gemini: "https://aistudio.google.com/app/apikey",
        groq: "https://console.groq.com/keys",
        "glm-ocr": "https://open.bigmodel.cn/usercenter/apikeys",
    };

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="outline" size="icon">
                    <Settings className="h-5 w-5" />
                </Button>
            </SheetTrigger>
            <SheetContent className="w-[400px] sm:w-[640px]">
                <SheetHeader>
                    <SheetTitle>Simulation Settings</SheetTitle>
                    <SheetDescription>
                        Configure OCR and Extraction providers independently.
                    </SheetDescription>
                </SheetHeader>

                <div className="py-6">
                    <Tabs defaultValue="ocr" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="ocr">OCR Layer</TabsTrigger>
                            <TabsTrigger value="extraction">Extraction Layer</TabsTrigger>
                        </TabsList>

                        <div className="mt-4 space-y-4">
                            {/* OCR SETTINGS */}
                            <TabsContent value="ocr" className="space-y-4">
                                <div className="space-y-2">
                                    <Label>OCR Provider</Label>
                                    <Select
                                        value={localConfig.ocrProvider}
                                        onValueChange={(val) =>
                                            setLocalConfig((prev) => ({
                                                ...prev,
                                                ocrProvider: val,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select OCR Provider" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {/* Filter providers only for OCR if we had types for them, currently using all */}
                                            {availableProviders.map((p) => (
                                                <SelectItem key={p.id} value={p.id}>
                                                    {p.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        Responsible for converting images to raw text.
                                    </p>
                                </div>

                                <Separator />

                                <div className="space-y-4">
                                    <Label className="text-sm font-semibold">API Keys (OCR)</Label>

                                    {/* GLM-OCR Key */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="key-glm" className="text-xs">Z.AI (GLM-OCR)</Label>
                                            <a href={apiKeyUrls["glm-ocr"]} target="_blank" className="text-[10px] text-blue-500 hover:underline">Get Key</a>
                                        </div>
                                        <Input
                                            id="key-glm"
                                            type="password"
                                            value={localConfig.apiKeys["glm-ocr"] || ""}
                                            onChange={(e) => updateApiKey("glm-ocr", e.target.value)}
                                            placeholder="Z.AI API Key"
                                        />
                                    </div>

                                    {/* Gemini Key */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="key-gemini" className="text-xs">Gemini Vision</Label>
                                            <a href={apiKeyUrls["gemini"]} target="_blank" className="text-[10px] text-blue-500 hover:underline">Get Key</a>
                                        </div>
                                        <Input
                                            id="key-gemini"
                                            type="password"
                                            value={localConfig.apiKeys["gemini"] || ""}
                                            onChange={(e) => updateApiKey("gemini", e.target.value)}
                                            placeholder="Gemini API Key"
                                        />
                                    </div>
                                </div>
                            </TabsContent>

                            {/* EXTRACTION SETTINGS */}
                            <TabsContent value="extraction" className="space-y-4">
                                <div className="space-y-2">
                                    <Label>LLM Provider</Label>
                                    <Select
                                        value={localConfig.extractionProvider}
                                        onValueChange={(val) =>
                                            setLocalConfig((prev) => ({
                                                ...prev,
                                                extractionProvider: val,
                                            }))
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Extraction Provider" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="groq">Groq (Llama 3.3)</SelectItem>
                                            <SelectItem value="gemini">Gemini 2.0 Flash</SelectItem>
                                            {/* Add DeepSeek later if needed */}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        Responsible for parsing raw text into JSON.
                                    </p>
                                </div>

                                <Separator />

                                <div className="space-y-4">
                                    <Label className="text-sm font-semibold">API Keys (Extraction)</Label>

                                    {/* Groq Key */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="key-groq" className="text-xs">Groq</Label>
                                            <a href={apiKeyUrls["groq"]} target="_blank" className="text-[10px] text-blue-500 hover:underline">Get Key</a>
                                        </div>
                                        <Input
                                            id="key-groq"
                                            type="password"
                                            value={localConfig.apiKeys["groq"] || ""}
                                            onChange={(e) => updateApiKey("groq", e.target.value)}
                                            placeholder="Groq API Key"
                                        />
                                    </div>

                                    {/* Gemini Key (Reused) */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="key-gemini-ex" className="text-xs">Gemini AI</Label>
                                            <span className="text-[10px] text-muted-foreground">Example: Same as OCR key</span>
                                        </div>
                                        <Input
                                            id="key-gemini-ex"
                                            type="password"
                                            value={localConfig.apiKeys["gemini"] || ""}
                                            onChange={(e) => updateApiKey("gemini", e.target.value)}
                                            placeholder="Gemini API Key"
                                        />
                                    </div>
                                </div>
                            </TabsContent>
                        </div>
                    </Tabs>
                </div>

                <SheetFooter>
                    <SheetClose asChild>
                        <Button onClick={handleSave} className="w-full">
                            <Save className="mr-2 h-4 w-4" />
                            Save Configuration
                        </Button>
                    </SheetClose>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
