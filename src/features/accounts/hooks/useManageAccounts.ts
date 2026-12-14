import {useState, useCallback, useMemo} from 'react';
import {useAppDispatch, useAppSelector} from '@/shared/hooks/redux';
import {
  removeAccount,
  removeKeyFromAccount,
  addKeyToAccount,
} from '@/features/accounts/store/accounts.actions';
import {
  setActiveAccount,
  clearActiveAccount,
} from '@/features/accounts/store/activeAccount.actions';
import {setAuth} from '@/features/auth/store/auth.actions';
import {Account} from '@/shared/types/actions.interfaces';
import {encryptString} from '@/services/crypto/encrypt.utils';
import {
  getMasterKey,
  updateDecryptedKey,
  removeDecryptedKey,
  removeAccountFromCache,
} from '@/services/crypto/mk.utils';
import {zeroize} from '@/utils/security.utils';

type KeyType = 'posting' | 'active' | 'memo' | 'owner';

export const useManageAccounts = () => {
  const dispatch = useAppDispatch();
  const accounts = useAppSelector(state => state.accounts);
  const activeAccount = useAppSelector(state => state.activeAccount);

  const mk = getMasterKey();

  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  const accountList = useMemo(() => (Array.isArray(accounts) ? accounts : []), [accounts]);

  const getStoredKeyTypes = useCallback((account: Account): KeyType[] => {
    if (!account?.keys) {
      return [];
    }
    return (['posting', 'active', 'memo', 'owner'] as KeyType[]).filter(k =>
      Reflect.get(account.keys, k),
    );
  }, []);

  const handleDeleteAccount = useCallback(
    (accountName: string) => {
      const isActiveDeleting = activeAccount?.name === accountName;
      const remaining = accountList.filter(a => a.name !== accountName);

      dispatch(removeAccount(accountName));
      removeAccountFromCache(accountName);
      setSelectedAccount(null);

      if (remaining.length === 0) {
        dispatch(clearActiveAccount());
        dispatch(setAuth({isUnlocked: true, hasAccounts: false}));
      } else if (isActiveDeleting && remaining[0]?.name) {
        void dispatch(setActiveAccount(remaining[0].name));
      }
    },
    [activeAccount, accountList, dispatch],
  );

  const handleKeyUpdate = useCallback(
    (accountName: string, keyType: KeyType, value: string) => {
      if (!mk) {
        return;
      }

      // Explicitly zeroize by encapsulating in an object for the duration of the method
      const sensitive = {value};
      const encryptedKey = encryptString(sensitive.value, mk);

      dispatch(addKeyToAccount(accountName, keyType, sensitive.value, mk));
      updateDecryptedKey(accountName, keyType, sensitive.value);
      zeroize(sensitive);

      // Synchronize local state with Redux update without relying on old closure
      setSelectedAccount(prev => {
        if (prev?.name !== accountName) {
          return prev;
        }
        return {
          ...prev,
          keys: {
            ...prev.keys,
            [keyType]: encryptedKey,
          },
        };
      });
    },
    [dispatch, mk],
  );

  const handleKeyDelete = useCallback(
    (accountName: string, keyType: KeyType) => {
      dispatch(removeKeyFromAccount(accountName, keyType));
      removeDecryptedKey(accountName, keyType);

      const updatedAccount = accountList.find(a => a.name === accountName);
      if (updatedAccount) {
        const {[keyType]: _, ...remainingKeys} = updatedAccount.keys;
        setSelectedAccount({...updatedAccount, keys: remainingKeys});
      }
    },
    [accountList, dispatch],
  );

  const handleSetActive = useCallback(
    (accountName: string) => {
      void dispatch(setActiveAccount(accountName));
      setSelectedAccount(null);
    },
    [dispatch],
  );

  return {
    accountList,
    activeAccount,
    selectedAccount,
    setSelectedAccount,
    getStoredKeyTypes,
    handleDeleteAccount,
    handleKeyUpdate,
    handleKeyDelete,
    handleSetActive,
  };
};
