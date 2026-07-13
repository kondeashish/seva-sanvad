import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.98]',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:scale-[0.98]',
        outline:
          'border border-input bg-background hover:bg-accent hover:text-accent-foreground active:scale-[0.98]',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80 active:scale-[0.98]',
        ghost: 'hover:bg-accent hover:text-accent-foreground active:scale-[0.98]',
        link: 'text-primary underline-offset-4 hover:underline',
        // Government specific variants
        government: 'bg-government-navy text-white hover:bg-government-navy/90 active:scale-[0.98]',
        success: 'bg-success text-white hover:bg-success/90 active:scale-[0.98]',
        warning: 'bg-warning text-warning-foreground hover:bg-warning/90 active:scale-[0.98]',
        info: 'bg-info text-white hover:bg-info/90 active:scale-[0.98]',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        xl: 'h-12 rounded-lg px-10 text-base',
        icon: 'h-10 w-10',
        'icon-sm': 'h-8 w-8',
        'icon-lg': 'h-12 w-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  loadingText?: string;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ 
    className, 
    variant, 
    size, 
    asChild = false, 
    loading = false,
    loadingText,
    icon,
    iconPosition = 'left',
    disabled,
    children,
    ...props 
  }, ref) => {
    // If loading, disable the button and show loading state
    const isDisabled = disabled || loading;

    if (asChild) {
      const slotClassName = cn(
        buttonVariants({ variant, size, className }),
        loading && 'pointer-events-none opacity-70',
      );

      // Not loading: preserve the plain Slot merge (single child).
      if (!loading) {
        return (
          <Slot className={slotClassName} ref={ref} {...props}>
            {children}
          </Slot>
        );
      }

      // Loading: inject the spinner into the slotted child so links/anchors
      // also reflect the busy state (previously ignored entirely).
      const child = React.isValidElement(children) ? children : null;
      const innerChildren = child
        ? (child.props as { children?: React.ReactNode }).children
        : children;
      const loadingContent = (
        <>
          <Spinner size="sm" label="" className="-ml-1 mr-2" />
          {loadingText ?? innerChildren}
        </>
      );

      return (
        <Slot
          className={slotClassName}
          ref={ref}
          aria-disabled={true}
          aria-busy={true}
          {...props}
        >
          {child ? React.cloneElement(child, undefined, loadingContent) : children}
        </Slot>
      );
    }

    // Regular button behavior
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={isDisabled}
        aria-disabled={isDisabled}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <Spinner size="sm" label="" className="-ml-1 mr-2" />
            {loadingText ?? children}
          </>
        ) : (
          <>
            {icon && iconPosition === 'left' && (
              <span className="mr-2 flex items-center">{icon}</span>
            )}
            {children}
            {icon && iconPosition === 'right' && (
              <span className="ml-2 flex items-center">{icon}</span>
            )}
          </>
        )}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };