/**
 * Avatar Component
 *
 * User profile picture with fallback to initials.
 * Supports loading state from Steem profile images.
 */

import React, {useState, useMemo, useCallback} from 'react';
import {View, Image, StyleSheet} from 'react-native';

import {useTheme} from '@/shared/context/theme.context';
import {AvatarSize, Colors} from '@/shared/styles/theme';
import Text from './Text';

type AvatarSizeType = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

const STEEM_AVATAR_HEADERS = {Referer: 'https://steemit.com'};

const AVATAR_FONT_SIZES: Record<AvatarSizeType, number> = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 32,
};

interface AvatarProps {
  /**
   * Steem username (will fetch profile image)
   */
  username?: string;

  /**
   * Direct image URL (overrides username)
   */
  imageUrl?: string;

  /**
   * Avatar size
   * @default 'md'
   */
  size?: AvatarSizeType;

  /**
   * Show border ring
   */
  showBorder?: boolean;

  /**
   * Border color (for active state, etc.)
   */
  borderColor?: string;
}

const AvatarComponent: React.FC<AvatarProps> = ({
  username,
  imageUrl,
  size = 'md',
  showBorder = false,
  borderColor,
}) => {
  const {theme} = useTheme();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const avatarSize = (size && Reflect.get(AvatarSize, size)) || AvatarSize.md || 40;
  const radius = avatarSize / 2;

  const url = useMemo(() => {
    if (imageUrl) {
      return imageUrl;
    }
    if (username) {
      // Steem profile image URL (strip leading @)
      const cleanUsername = username.trim().toLowerCase().replace(/^@+/, '');
      return `https://steemitimages.com/u/${cleanUsername}/avatar`;
    }
    return null;
  }, [imageUrl, username]);

  const hasError = Boolean(url && failedUrl === url);
  const showImage = Boolean(url && !hasError);

  const imageSource = useMemo(
    () => (url ? {uri: url, headers: STEEM_AVATAR_HEADERS} : null),
    [url],
  );

  const handleImageError = useCallback(() => {
    if (url) {
      setFailedUrl(url);
    }
  }, [url]);

  const initials = useMemo(() => {
    if (!username) {
      return '?';
    }
    const cleanUsername = username.trim().replace(/^@+/, '');
    return cleanUsername ? cleanUsername.slice(0, 2).toUpperCase() : '?';
  }, [username]);

  const fontSize = (size && Reflect.get(AVATAR_FONT_SIZES, size)) || 14;

  const containerStyles = [
    styles.container,
    {
      width: avatarSize,
      height: avatarSize,
      borderRadius: radius,
      backgroundColor: showImage ? theme.surface : Colors.primary,
    },
    showBorder && {
      borderWidth: 2,
      borderColor: borderColor || Colors.primary,
    },
  ];

  return (
    <View style={containerStyles}>
      {showImage && imageSource ? (
        <Image
          source={imageSource}
          style={styles.image}
          resizeMode="cover"
          resizeMethod="resize"
          fadeDuration={0}
          onError={handleImageError}
        />
      ) : (
        <Text
          style={{
            color: Colors.white,
            fontSize,
            fontWeight: '600',
          }}>
          {initials}
        </Text>
      )}
    </View>
  );
};

const Avatar = React.memo(AvatarComponent);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});

export default Avatar;
