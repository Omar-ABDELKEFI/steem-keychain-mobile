/**
 * Error Boundary Component
 *
 * Catches JavaScript errors in child components.
 */

import React, {Component, ErrorInfo, ReactNode} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';

interface Props {
  children: ReactNode;
  FallbackComponent?: React.ComponentType<{error: Error; resetError: () => void}>;
  onError?: (error: Error, stackTrace: string) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  resetKey: number;
}

const redactSensitiveMessage = (message: string): string => {
  if (!message) {
    return 'An unexpected error occurred.';
  }
  return message
    .replace(/5[HJK][1-9A-HJ-NP-Za-km-z]{49}/g, '[REDACTED_WIF]')
    .replace(/[0-9a-fA-F]{64}/g, '[REDACTED_HEX]');
};

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {hasError: false, error: null, resetKey: 0};
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    const safeError = new Error(redactSensitiveMessage(error.message));
    safeError.name = error.name;
    return {hasError: true, error: safeError};
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (this.props.onError) {
      this.props.onError(error, errorInfo.componentStack || '');
    }
  }

  handleRetry = (): void => {
    this.setState(prev => ({
      hasError: false,
      error: null,
      resetKey: prev.resetKey + 1,
    }));
  };

  render(): ReactNode {
    if (this.state.hasError && this.state.error) {
      if (this.props.FallbackComponent) {
        return (
          <this.props.FallbackComponent error={this.state.error} resetError={this.handleRetry} />
        );
      }
      return (
        <View style={styles.fallbackContainer}>
          <Text style={styles.fallbackTitle}>Something went wrong.</Text>
          <Text style={styles.fallbackError}>{this.state.error.message}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={this.handleRetry}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return <React.Fragment key={this.state.resetKey}>{this.props.children}</React.Fragment>;
  }
}

const styles = StyleSheet.create({
  fallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
  },
  fallbackTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333333',
  },
  fallbackError: {
    fontSize: 14,
    color: '#cc0000',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#007bff',
    borderRadius: 5,
  },
  retryText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ErrorBoundary;
