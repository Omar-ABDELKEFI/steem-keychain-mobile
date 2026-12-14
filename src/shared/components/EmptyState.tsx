/**
 * EmptyState Component
 *
 * Reusable component for displaying empty states with illustrations.
 * Uses the beautiful teal-purple gradient illustrations from assets.
 */

import React, {useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ImageSourcePropType,
  useWindowDimensions,
} from 'react-native';
import {useTheme} from '@/shared/context/theme.context';
import {EmptyWallet, EmptyOffline} from 'src/assets/images/empty-states';

export type EmptyStateVariant =
  'wallet' | 'offline' | 'transactions' | 'history' | 'delegations' | 'generic';

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  title?: string;
  subtitle?: string;
  size?: 'small' | 'medium' | 'large';
}

const VARIANT_CONFIG: Record<
  EmptyStateVariant,
  {
    image: ImageSourcePropType;
    defaultTitle: string;
    defaultSubtitle?: string;
  }
> = {
  wallet: {
    image: EmptyWallet,
    defaultTitle: 'No Transactions Yet',
    defaultSubtitle: 'Your transaction history will appear here',
  },
  offline: {
    image: EmptyOffline,
    defaultTitle: 'No Internet Connection',
    defaultSubtitle: 'Please check your network settings',
  },
  transactions: {
    image: EmptyWallet,
    defaultTitle: 'No Transactions Found',
    defaultSubtitle: 'Try adjusting your filters',
  },
  history: {
    image: EmptyWallet,
    defaultTitle: 'No Activity Yet',
    defaultSubtitle: 'Your account activity will appear here',
  },
  delegations: {
    image: EmptyWallet,
    defaultTitle: 'No Delegations',
    defaultSubtitle: 'You have no active delegations',
  },
  generic: {
    image: EmptyWallet,
    defaultTitle: 'Nothing Here',
    defaultSubtitle: 'Check back later',
  },
};

const SIZE_CONFIG = {
  small: {
    imageWidth: 180,
    titleSize: 15,
    subtitleSize: 13,
    spacing: 10,
  },
  medium: {
    imageWidth: 260,
    titleSize: 17,
    subtitleSize: 15,
    spacing: 14,
  },
  large: {
    imageWidth: 320,
    titleSize: 19,
    subtitleSize: 15,
    spacing: 18,
  },
};

const EmptyState: React.FC<EmptyStateProps> = ({
  variant = 'generic',
  title,
  subtitle,
  size = 'medium',
}) => {
  const {theme} = useTheme();
  const {width: screenWidth} = useWindowDimensions();

  const config = Reflect.get(VARIANT_CONFIG, variant);
  const sizeConfig = Reflect.get(SIZE_CONFIG, size);

  const imageSize = useMemo(() => {
    // Responsive sizing - max 60% of screen width
    const maxWidth = Math.min(sizeConfig.imageWidth, screenWidth * 0.6);
    // Images are roughly square or slightly wider
    return {
      width: maxWidth,
      height: maxWidth * 0.8, // Slightly shorter for aspect ratio
    };
  }, [screenWidth, sizeConfig.imageWidth]);

  return (
    <View style={styles.container}>
      <Image source={config.image} style={[styles.image, imageSize]} resizeMode="contain" />
      {(title || config.defaultTitle) && (
        <Text
          style={[
            styles.title,
            {
              color: theme.text,
              fontSize: sizeConfig.titleSize,
              marginTop: sizeConfig.spacing,
            },
          ]}>
          {title || config.defaultTitle}
        </Text>
      )}
      {(subtitle || config.defaultSubtitle) && (
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.textSecondary,
              fontSize: sizeConfig.subtitleSize,
              marginTop: sizeConfig.spacing / 2,
            },
          ]}>
          {subtitle || config.defaultSubtitle}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  image: {
    // Size set dynamically
  },
  title: {
    fontFamily: 'Inter-SemiBold',
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    maxWidth: 280,
  },
});

export default React.memo(EmptyState);
