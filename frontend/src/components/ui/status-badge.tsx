import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const statusBadgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      status: {
        submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
        acknowledged: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
        pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
        'in-progress': 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
        resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
        escalated: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
        closed: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
        draft: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
        active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
        inactive: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
      },
      priority: {
        low: 'bg-gray-100 text-gray-700',
        medium: 'bg-blue-100 text-blue-700',
        high: 'bg-orange-100 text-orange-700',
        urgent: 'bg-red-100 text-red-700',
      },
    },
    defaultVariants: {
      status: 'pending',
    },
  }
);

export type FeedbackStatusType =
  | 'submitted'
  | 'acknowledged'
  | 'pending'
  | 'in-progress'
  | 'resolved'
  | 'escalated'
  | 'closed'
  | 'draft'
  | 'active'
  | 'inactive';

export type PriorityType = 'low' | 'medium' | 'high' | 'urgent';

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusBadgeVariants> {
  label?: string;
}

export function StatusBadge({
  className,
  status,
  priority,
  label,
  children,
  ...props
}: StatusBadgeProps) {
  const variant = priority ? { priority } : { status };
  return (
    <span
      className={cn(statusBadgeVariants(variant), className)}
      role="status"
      {...props}
    >
      {children ?? label}
    </span>
  );
}

export function getStatusVariant(status: string): FeedbackStatusType {
  const normalized = status.toLowerCase().replace(/_/g, '-');
  const aliases: Record<string, FeedbackStatusType> = {
    approved: 'resolved',
    completed: 'resolved',
  };
  if (aliases[normalized]) {
    return aliases[normalized];
  }
  const valid: FeedbackStatusType[] = [
    'submitted',
    'acknowledged',
    'pending',
    'in-progress',
    'resolved',
    'escalated',
    'closed',
    'draft',
    'active',
    'inactive',
  ];
  return valid.includes(normalized as FeedbackStatusType)
    ? (normalized as FeedbackStatusType)
    : 'pending';
}
