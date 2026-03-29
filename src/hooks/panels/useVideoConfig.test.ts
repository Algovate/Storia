import { describe, expect, it } from "vitest";
import { buildVideoConfigPersistenceUpdate } from "./useVideoConfig";

describe("buildVideoConfigPersistenceUpdate", () => {
    it("maps targetDuration to targetVideoDuration and keeps optimistic state fields in sync", () => {
        const result = buildVideoConfigPersistenceUpdate("targetDuration", 7.5);

        expect(result.configUpdates).toMatchObject({
            duration: 7.5,
            targetDuration: 7.5,
        });
        expect(result.dbFieldName).toBe("targetVideoDuration");
        expect(result.dbValue).toBe(7.5);
    });

    it("maps duration to targetVideoDuration for legacy callers", () => {
        const result = buildVideoConfigPersistenceUpdate("duration", 9);

        expect(result.configUpdates).toMatchObject({
            duration: 9,
            targetDuration: 9,
        });
        expect(result.dbFieldName).toBe("targetVideoDuration");
        expect(result.dbValue).toBe(9);
    });

    it("passes through non-duration fields unchanged", () => {
        const result = buildVideoConfigPersistenceUpdate("cameraMotion", "push-in");

        expect(result.configUpdates).toMatchObject({
            cameraMotion: "push-in",
        });
        expect(result.dbFieldName).toBe("cameraMotion");
        expect(result.dbValue).toBe("push-in");
    });
});
