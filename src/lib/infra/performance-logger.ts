
import { logger } from "@/lib/infra/logger";

export class LogTimer {
    private label: string;
    private startTime: number;

    constructor(label: string) {
        this.label = label;
        this.startTime = performance.now();
        logger.debug(`[Timer Start] ${this.label}`);
    }

    end() {
        const endTime = performance.now();
        const duration = endTime - this.startTime;
        logger.debug(`[Timer End] ${this.label}: ${duration.toFixed(2)}ms`, { label: this.label, duration });
        return duration;
    }

    static start(label: string) {
        return new LogTimer(label);
    }
}
