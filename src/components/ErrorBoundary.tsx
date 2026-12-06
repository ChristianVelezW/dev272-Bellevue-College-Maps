import { PrimaryButton } from "@/components/PrimaryButton";
import { colors } from "@/constants/colors";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Component, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

export type ErrorFallbackProps = {
  error: Error;
  retry: () => void | Promise<unknown>;
};

export function ErrorFallback({ error, retry }: ErrorFallbackProps) {
  return (
    <View style={styles.container} testID="error-boundary-fallback">
      <View style={styles.iconBadge}>
        <Ionicons name="alert-circle-outline" size={32} color={colors.danger} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Something went wrong
      </Text>
      <Text style={styles.message}>
        {error.message ||
          "An unexpected error occurred while loading this screen."}
      </Text>
      <PrimaryButton
        label="Try Again"
        iconName="refresh"
        onPress={retry}
        style={styles.button}
      />
    </View>
  );
}

type ErrorBoundaryProps = {
  children: ReactNode;
  onReset?: () => void;
};

type ErrorBoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  handleRetry = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <ErrorFallback error={this.state.error} retry={this.handleRetry} />
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.secondaryText,
    textAlign: "center",
    maxWidth: 320,
  },
  button: {
    alignSelf: "stretch",
    marginTop: 8,
  },
});
