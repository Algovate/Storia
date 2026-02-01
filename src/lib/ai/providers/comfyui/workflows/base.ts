
import { ComfyUIClient } from "../client";

export interface WorkflowContext {
    client: ComfyUIClient;
}

export abstract class ComfyUIWorkflow<InputType, OutputType> {
    abstract workflowPath: string;

    /**
     * Loads and patches the workflow with the given input.
     * @param input Input parameters for the generation
     * @param context Context providing client utilities (e.g. for uploads)
     * @returns The patched workflow JSON object
     */
    abstract prepare(input: InputType, context: WorkflowContext): Promise<any>;

    /**
     * Processes the raw execution result into the expected output format.
     * @param result Raw result from client (buffer + mimeType)
     */
    abstract processResult(result: { data: Buffer, mimeType: string }): Promise<OutputType>;
}
