import { execSync } from 'node:child_process';

/**
 * Detect and configure system proxy settings
 */
export function setupSystemProxy() {
    // Check if proxy is already set in environment
    if (process.env.HTTP_PROXY || process.env.HTTPS_PROXY ||
        process.env.http_proxy || process.env.https_proxy) {
        return; // Already configured
    }

    try {
        // Try to get system proxy settings (macOS)
        if (process.platform === 'darwin') {
            const proxyInfo = execSync('scutil --proxy', { encoding: 'utf-8' });
            const httpEnabled = proxyInfo.match(/HTTPEnable\s*:\s*1/);
            const httpsEnabled = proxyInfo.match(/HTTPSEnable\s*:\s*1/);

            if (httpEnabled || httpsEnabled) {
                const httpProxy = proxyInfo.match(/HTTPProxy\s*:\s*([^\n]+)/);
                const httpPort = proxyInfo.match(/HTTPPort\s*:\s*(\d+)/);
                const httpsProxy = proxyInfo.match(/HTTPSProxy\s*:\s*([^\n]+)/);
                const httpsPort = proxyInfo.match(/HTTPSPort\s*:\s*(\d+)/);

                if (httpProxy && httpPort) {
                    const proxyUrl = `http://${httpProxy[1].trim()}:${httpPort[1].trim()}`;
                    process.env.HTTP_PROXY = proxyUrl;
                    process.env.http_proxy = proxyUrl;
                    console.log(`Using system HTTP proxy: ${proxyUrl}`);
                }

                if (httpsProxy && httpsPort) {
                    const proxyUrl = `http://${httpsProxy[1].trim()}:${httpsPort[1].trim()}`;
                    process.env.HTTPS_PROXY = proxyUrl;
                    process.env.https_proxy = proxyUrl;
                    console.log(`Using system HTTPS proxy: ${proxyUrl}`);
                } else if (httpProxy && httpPort) {
                    // Use HTTP proxy for HTTPS if no HTTPS proxy is set
                    const proxyUrl = `http://${httpProxy[1].trim()}:${httpPort[1].trim()}`;
                    process.env.HTTPS_PROXY = proxyUrl;
                    process.env.https_proxy = proxyUrl;
                }
            }
        }
        // Linux/Windows logic can be added here if needed
    } catch (error) {
        // Silently fail if proxy detection fails
        // This is expected if proxy is not configured or command is not available
    }
}

export async function setupGlobalAgent() {
    const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy ||
        process.env.HTTP_PROXY || process.env.http_proxy;

    if (proxyUrl) {
        try {
            // Set global-agent environment variables
            process.env.GLOBAL_AGENT_HTTP_PROXY = proxyUrl;
            process.env.GLOBAL_AGENT_HTTPS_PROXY = proxyUrl;

            // Bootstrap global-agent (must be done before any HTTP requests)
            // @ts-expect-error - global-agent does not have types
            const globalAgent = await import('global-agent');
            globalAgent.bootstrap();
            console.log('Global proxy agent initialized');
        } catch (e) {
            // global-agent not available, continue without it
            console.warn('Failed to initialize global-agent:', e);
        }
    }
}
