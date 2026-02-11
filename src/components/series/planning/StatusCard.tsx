import React, { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';

export type StatusType = 'success' | 'warning' | 'error' | 'info' | 'pending';

interface StatusCardProps {
    title: string;
    icon?: LucideIcon;
    status?: StatusType;
    statusText?: string;
    children: ReactNode;
    actions?: ReactNode;
    className?: string;
}

const statusStyles: Record<StatusType, { bg: string; border: string; text: string; badge: string }> = {
    success: {
        bg: 'bg-green-50',
        border: 'border-green-200',
        text: 'text-green-700',
        badge: 'bg-green-100 text-green-700',
    },
    warning: {
        bg: 'bg-yellow-50',
        border: 'border-yellow-200',
        text: 'text-yellow-700',
        badge: 'bg-yellow-100 text-yellow-700',
    },
    error: {
        bg: 'bg-red-50',
        border: 'border-red-200',
        text: 'text-red-700',
        badge: 'bg-red-100 text-red-700',
    },
    info: {
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        text: 'text-blue-700',
        badge: 'bg-blue-100 text-blue-700',
    },
    pending: {
        bg: 'bg-gray-50',
        border: 'border-gray-200',
        text: 'text-gray-700',
        badge: 'bg-gray-100 text-gray-700',
    },
};

export function StatusCard({
    title,
    icon: Icon,
    status = 'info',
    statusText,
    children,
    actions,
    className = '',
}: StatusCardProps) {
    const styles = statusStyles[status];

    return (
        <div
            className={`
        rounded-lg border-2 p-6 transition-all duration-200
        ${styles.bg} ${styles.border}
        ${className}
      `}
        >
            {/* Header */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    {Icon && <Icon className={`w-6 h-6 ${styles.text}`} />}
                    <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
                </div>
                {statusText && (
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${styles.badge}`}>
                        {statusText}
                    </span>
                )}
            </div>

            {/* Content */}
            <div className="text-gray-700 space-y-3">{children}</div>

            {/* Actions */}
            {actions && (
                <div className="mt-6 pt-4 border-t border-gray-200 flex gap-3">
                    {actions}
                </div>
            )}
        </div>
    );
}
