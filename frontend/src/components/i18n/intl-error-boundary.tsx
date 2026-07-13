'use client';

import React from 'react';

type IntlErrorBoundaryProps = {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  sectionName?: string;
};

type IntlErrorBoundaryState = {
  hasError: boolean;
};

export class IntlErrorBoundary extends React.Component<
  IntlErrorBoundaryProps,
  IntlErrorBoundaryState
> {
  override state: IntlErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): IntlErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error) {
    if (process.env.NODE_ENV === 'development') {
      console.error(
        `Translation error${this.props.sectionName ? ` in ${this.props.sectionName}` : ''}:`,
        error
      );
    }
  }

  override render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <section className="py-16 sm:py-20">
            <div className="container-government text-center text-muted-foreground">
              {this.props.sectionName
                ? `Unable to load ${this.props.sectionName} content.`
                : 'Unable to load section content.'}
            </div>
          </section>
        )
      );
    }

    return this.props.children;
  }
}
