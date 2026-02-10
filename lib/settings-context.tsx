"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export interface ProviderConfig {
    id: string;
    name: string;
    apiKey: string;
    isValid: boolean;
    enabled: boolean;
    capabilities: {
        ocr: boolean;
        extraction: boolean;
    };
}

interface SettingsContextType {
    providers: Record<string, ProviderConfig>;
    activeOcrProvider: string;
    activeExtractionProvider: string;
    updateProviderKey: (providerId: string, apiKey: string) => void;
    setProviderStatus: (providerId: string, isValid: boolean) => void;
    setActiveOcrProvider: (providerId: string) => void;
    setActiveExtractionProvider: (providerId: string) => void;
    getApiKey: (providerId: string) => string | undefined;
}

const defaultProviders: Record<string, ProviderConfig> = {
    "groq": {
        id: "groq",
        name: "Groq (Fastest)",
        apiKey: "",
        isValid: false,
        enabled: true,
        capabilities: { ocr: true, extraction: true },
    },
    "glm-ocr": {
        id: "glm-ocr",
        name: "Z.AI (GLM-OCR)",
        apiKey: "",
        isValid: false,
        enabled: true,
        capabilities: { ocr: true, extraction: false },
    },
    "gemini": {
        id: "gemini",
        name: "Google Gemini",
        apiKey: "",
        isValid: false,
        enabled: true,
        capabilities: { ocr: true, extraction: true },
    },
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const [providers, setProviders] = useState<Record<string, ProviderConfig>>(defaultProviders);
    const [activeOcrProvider, setActiveOcrProvider] = useState("glm-ocr");
    const [activeExtractionProvider, setActiveExtractionProvider] = useState("gemini");
    const [isLoaded, setIsLoaded] = useState(false);

    // Load from localStorage on mount
    useEffect(() => {
        const stored = localStorage.getItem("invoice-ocr-settings");
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                // Merge stored config with default structure to handle new fields/providers
                setProviders((prev) => {
                    const merged = { ...prev };
                    Object.keys(parsed.providers || {}).forEach(key => {
                        if (merged[key]) {
                            merged[key] = { ...merged[key], ...parsed.providers[key] };
                        }
                    });
                    return merged;
                });
                if (parsed.activeOcrProvider) setActiveOcrProvider(parsed.activeOcrProvider);
                if (parsed.activeExtractionProvider) setActiveExtractionProvider(parsed.activeExtractionProvider);
            } catch (e) {
                console.error("Failed to parse settings", e);
            }
        }
        setIsLoaded(true);
    }, []);

    // Save to localStorage on change
    useEffect(() => {
        if (isLoaded) {
            localStorage.setItem("invoice-ocr-settings", JSON.stringify({
                providers,
                activeOcrProvider,
                activeExtractionProvider
            }));
        }
    }, [providers, activeOcrProvider, activeExtractionProvider, isLoaded]);

    const updateProviderKey = (providerId: string, apiKey: string) => {
        setProviders((prev) => ({
            ...prev,
            [providerId]: { ...prev[providerId], apiKey, isValid: false }, // Reset validity on change
        }));
    };

    const setProviderStatus = (providerId: string, isValid: boolean) => {
        setProviders((prev) => ({
            ...prev,
            [providerId]: { ...prev[providerId], isValid },
        }));
    };

    const getApiKey = (providerId: string) => {
        return providers[providerId]?.apiKey;
    };

    return (
        <SettingsContext.Provider
            value={{
                providers,
                activeOcrProvider,
                activeExtractionProvider,
                updateProviderKey,
                setProviderStatus,
                setActiveOcrProvider,
                setActiveExtractionProvider,
                getApiKey,
            }}
        >
            {children}
        </SettingsContext.Provider>
    );
}

export function useSettings() {
    const context = useContext(SettingsContext);
    if (context === undefined) {
        throw new Error("useSettings must be used within a SettingsProvider");
    }
    return context;
}
