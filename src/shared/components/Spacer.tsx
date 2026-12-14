/**
 * Spacer Component
 *
 * Empty space utility component.
 */

import React from 'react';
import {View} from 'react-native';

import {Spacing} from '@/shared/styles/theme';

type SpacerSize = 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'xxxl';

interface SpacerProps {
  /**
   * Size preset
   * @default 'md'
   */
  size?: SpacerSize;

  /**
   * Custom height (overrides size)
   */
  height?: number;

  /**
   * Custom width for horizontal spacing
   */
  width?: number;

  /**
   * Flex to fill remaining space
   */
  flex?: boolean;
}

const Spacer: React.FC<SpacerProps> = ({size = 'md', height, width, flex}) => {
  const getSize = (): number => {
    return Reflect.get(Spacing, size);
  };

  if (flex) {
    return <View style={{flex: 1}} />;
  }

  return (
    <View
      style={{
        height: height ?? getSize(),
        width: width,
      }}
    />
  );
};

export default Spacer;
