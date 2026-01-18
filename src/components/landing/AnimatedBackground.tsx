"use client";

interface AnimatedBackgroundProps {
    variant?: "default" | "minimal";
    opacity?: number;
}

export function AnimatedBackground({ variant = "default", opacity = 60 }: AnimatedBackgroundProps) {
    const orbs = variant === "minimal" 
        ? [
            { top: "20%", left: "10%", size: "w-72 h-72", color: "bg-primary/20", delay: "" },
            { top: "40%", right: "20%", size: "w-96 h-96", color: "bg-chart-2/15", delay: "delay-200" },
            { bottom: "40%", left: "1/4", size: "w-64 h-64", color: "bg-accent/20", delay: "delay-400" },
            { top: "1/2", right: "1/4", size: "w-48 h-48", color: "bg-chart-3/15", delay: "delay-600" },
        ]
        : [
            { top: "20%", left: "10%", size: "w-72 h-72", color: "bg-primary/25", delay: "" },
            { top: "40%", right: "20%", size: "w-96 h-96", color: "bg-chart-2/20", delay: "delay-200" },
            { bottom: "40%", left: "1/4", size: "w-64 h-64", color: "bg-accent/25", delay: "delay-400" },
            { top: "1/2", right: "1/4", size: "w-48 h-48", color: "bg-chart-3/20", delay: "delay-600" },
            { bottom: "20%", right: "1/3", size: "w-80 h-80", color: "bg-chart-4/15", delay: "delay-800" },
        ];

    return (
        <>
            {/* Background Mesh Effect */}
            <div 
                className="fixed inset-0 gradient-mesh pointer-events-none animate-gradient"
                style={{ opacity: opacity / 100 }}
            />

            {/* Floating Decorative Elements */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                {orbs.map((orb, index) => (
                    <div
                        key={index}
                        className={`absolute ${orb.size} ${orb.color} rounded-full blur-3xl animate-float ${orb.delay}`}
                        style={{
                            top: orb.top,
                            left: orb.left,
                            right: orb.right,
                            bottom: orb.bottom,
                        }}
                    />
                ))}
            </div>
        </>
    );
}
