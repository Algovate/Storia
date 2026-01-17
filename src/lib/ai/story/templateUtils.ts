/**
 * Template Utilities for Story Parsing
 * 
 * Simple template string replacement for prompt building
 */

/**
 * Get a template by name from the configuration
 * 
 * NOTE: This function dynamically imports server-only configuration
 * to prevent client-side code from importing Node.js modules.
 * 
 * @param templateName Name of the template to retrieve
 * @returns Template string
 * @throws Error if template is not found
 */
export async function getTemplate(templateName: string): Promise<string> {
    const { getStoryParseTemplatesConfig } = await import("@/lib/config/server");
    const config = getStoryParseTemplatesConfig();
    const template = config.templates[templateName];
    
    if (!template) {
        throw new Error(`Template '${templateName}' not found in config/templates/`);
    }
    
    return template;
}

/**
 * Build a prompt by replacing template variables
 * 
 * @param template Template string with {variableName} placeholders
 * @param variables Object mapping variable names to values
 * @returns Prompt string with variables replaced
 */
export function buildPrompt(
    template: string,
    variables: Record<string, string>
): string {
    let result = template;
    
    for (const [key, value] of Object.entries(variables)) {
        // Replace both {key} and ${key} formats
        const patterns = [
            new RegExp(`\\{${key}\\}`, 'g'),
            new RegExp(`\\$\\{${key}\\}`, 'g')
        ];
        
        for (const pattern of patterns) {
            result = result.replace(pattern, value || '');
        }
    }
    
    // Clean up empty lines that may result from optional sections
    result = result.replace(/\n{3,}/g, '\n\n');
    
    return result.trim();
}
