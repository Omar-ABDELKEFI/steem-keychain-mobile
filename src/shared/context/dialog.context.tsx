/**
 * Dialog Context
 *
 * Provides global access to show confirmation dialogs and action sheets from anywhere in the app.
 * Uses Promise-based API for easy async/await usage.
 */

import React, {createContext, useContext, useState, useCallback, useRef, ReactNode} from 'react';
import ConfirmDialog, {DialogVariant} from '@/shared/components/ConfirmDialog';
import ActionSheet, {ActionSheetOption} from '@/shared/components/ActionSheet';
import type {IoniconsName} from '@/shared/styles/theme/icons';

// Options for showing a confirm dialog
export interface ConfirmDialogOptions {
  /** Dialog title */
  title: string;
  /** Dialog message */
  message: string;
  /** Dialog variant */
  variant?: DialogVariant;
  /** Confirm button label */
  confirmLabel?: string;
  /** Cancel button label */
  cancelLabel?: string;
  /** Optional icon for confirm button */
  confirmIcon?: IoniconsName;
  /** Whether to show cancel button */
  showCancel?: boolean;
}

// Options for showing an action sheet
export interface ActionSheetOptions {
  /** Sheet title */
  title: string;
  /** Optional message */
  message?: string;
  /** Options to display */
  options: ActionSheetOption[];
  /** Cancel button label */
  cancelLabel?: string;
}

// Context type
interface DialogContextType {
  /** Show a confirmation dialog and return true if confirmed, false if cancelled */
  showConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  /** Show a simple alert dialog (no cancel button) */
  showAlert: (title: string, message: string, variant?: DialogVariant) => Promise<void>;
  /** Show an action sheet with multiple options, returns the selected value or null if cancelled */
  showActionSheet: (options: ActionSheetOptions) => Promise<string | number | null>;
}

// Create context
const DialogContext = createContext<DialogContextType | undefined>(undefined);

// Internal state for dialog
interface DialogState extends ConfirmDialogOptions {
  visible: boolean;
  resolve: ((value: boolean) => void) | null;
}

// Internal state for action sheet
interface ActionSheetState extends ActionSheetOptions {
  visible: boolean;
  resolve: ((value: string | number | null) => void) | null;
}

const initialDialogState: DialogState = {
  visible: false,
  title: '',
  message: '',
  variant: 'info',
  resolve: null,
};

const initialActionSheetState: ActionSheetState = {
  visible: false,
  title: '',
  options: [],
  resolve: null,
};

// Provider component
interface DialogProviderProps {
  children: ReactNode;
}

interface QueuedDialog extends ConfirmDialogOptions {
  resolve: (value: boolean) => void;
}

interface QueuedActionSheet extends ActionSheetOptions {
  resolve: (value: string | number | null) => void;
}

export const DialogProvider: React.FC<DialogProviderProps> = ({children}) => {
  const [dialogState, setDialogState] = useState<DialogState>(initialDialogState);
  const [actionSheetState, setActionSheetState] =
    useState<ActionSheetState>(initialActionSheetState);
  const [loading, setLoading] = useState(false);

  const dialogQueueRef = useRef<QueuedDialog[]>([]);
  const dialogActiveRef = useRef(false);
  const actionSheetQueueRef = useRef<QueuedActionSheet[]>([]);
  const actionSheetActiveRef = useRef(false);

  const showNextDialog = useCallback(() => {
    const next = dialogQueueRef.current.shift();
    if (next) {
      dialogActiveRef.current = true;
      setDialogState({
        ...initialDialogState,
        ...next,
        visible: true,
      });
    } else {
      dialogActiveRef.current = false;
      setDialogState(prev => ({...prev, visible: false, resolve: null}));
    }
  }, []);

  const showNextActionSheet = useCallback(() => {
    const next = actionSheetQueueRef.current.shift();
    if (next) {
      actionSheetActiveRef.current = true;
      setActionSheetState({
        ...initialActionSheetState,
        ...next,
        visible: true,
      });
    } else {
      actionSheetActiveRef.current = false;
      setActionSheetState(prev => ({...prev, visible: false, resolve: null}));
    }
  }, []);

  // Show confirmation dialog (FIFO queued so concurrent calls never drop a promise)
  const showConfirm = useCallback((options: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise(resolve => {
      const entry: QueuedDialog = {...options, resolve};
      if (!dialogActiveRef.current) {
        dialogActiveRef.current = true;
        setDialogState({
          ...initialDialogState,
          ...entry,
          visible: true,
        });
      } else {
        dialogQueueRef.current.push(entry);
      }
    });
  }, []);

  // Show simple alert (single button, FIFO queued)
  const showAlert = useCallback(
    (title: string, message: string, variant: DialogVariant = 'info'): Promise<void> => {
      return showConfirm({
        title,
        message,
        variant,
        showCancel: false,
        confirmLabel: 'OK',
      }).then(() => undefined);
    },
    [showConfirm],
  );

  // Show action sheet (FIFO queued)
  const showActionSheet = useCallback(
    (options: ActionSheetOptions): Promise<string | number | null> => {
      return new Promise(resolve => {
        const entry: QueuedActionSheet = {...options, resolve};
        if (!actionSheetActiveRef.current) {
          actionSheetActiveRef.current = true;
          setActionSheetState({
            ...initialActionSheetState,
            ...entry,
            visible: true,
          });
        } else {
          actionSheetQueueRef.current.push(entry);
        }
      });
    },
    [],
  );

  // Handle confirm
  const handleConfirm = useCallback(() => {
    if (dialogState.resolve) {
      dialogState.resolve(true);
    }
    setLoading(false);
    showNextDialog();
  }, [dialogState, showNextDialog]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    if (dialogState.resolve) {
      dialogState.resolve(false);
    }
    setLoading(false);
    showNextDialog();
  }, [dialogState, showNextDialog]);

  // Handle action sheet select
  const handleActionSheetSelect = useCallback(
    (value: string | number) => {
      if (actionSheetState.resolve) {
        actionSheetState.resolve(value);
      }
      showNextActionSheet();
    },
    [actionSheetState, showNextActionSheet],
  );

  // Handle action sheet cancel
  const handleActionSheetCancel = useCallback(() => {
    if (actionSheetState.resolve) {
      actionSheetState.resolve(null);
    }
    showNextActionSheet();
  }, [actionSheetState, showNextActionSheet]);

  const contextValue = React.useMemo(
    () => ({showConfirm, showAlert, showActionSheet}),
    [showConfirm, showAlert, showActionSheet],
  );

  return (
    <DialogContext.Provider value={contextValue}>
      {children}
      <ConfirmDialog
        visible={dialogState.visible}
        title={dialogState.title}
        message={dialogState.message}
        variant={dialogState.variant}
        confirmLabel={dialogState.confirmLabel}
        cancelLabel={dialogState.cancelLabel}
        confirmIcon={dialogState.confirmIcon}
        showCancel={dialogState.showCancel}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        loading={loading}
      />
      <ActionSheet
        visible={actionSheetState.visible}
        title={actionSheetState.title}
        message={actionSheetState.message}
        options={actionSheetState.options}
        cancelLabel={actionSheetState.cancelLabel}
        onSelect={handleActionSheetSelect}
        onCancel={handleActionSheetCancel}
      />
    </DialogContext.Provider>
  );
};

// Hook for using dialog
export const useDialog = (): DialogContextType => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return context;
};

export default DialogContext;
