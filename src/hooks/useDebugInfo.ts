import { useState } from "react";

export function useDebugInfo() {
    const [debugTab, setDebugTab] = useState<string>("request");
    const [showDebugSheet, setShowDebugSheet] = useState(false);
    const [aiProviderRequest, setAiProviderRequest] = useState<Record<string, unknown> | null>(null);
    const [aiProviderResponse, setAiProviderResponse] = useState<Record<string, unknown> | null>(null);

    const extractDebugInfo = (data: { debug?: { request?: Record<string, unknown>; response?: Record<string, unknown> }; data?: { debug?: { request?: Record<string, unknown>; response?: Record<string, unknown> } } }) => {
        if (data.data?.debug) {
            setAiProviderRequest(data.data.debug.request || null);
            setAiProviderResponse(data.data.debug.response || null);
        } else if (data.debug) {
            setAiProviderRequest(data.debug.request || null);
            setAiProviderResponse(data.debug.response || null);
        } else {
            setAiProviderRequest(null);
            setAiProviderResponse(null);
        }
    };

    return {
        debugTab,
        setDebugTab,
        showDebugSheet,
        setShowDebugSheet,
        aiProviderRequest,
        aiProviderResponse,
        extractDebugInfo,
    };
}
