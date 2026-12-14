/**
 * Steem Keychain Mobile - Browser Progress Bar
 *
 * Shows page loading progress at the top of the browser.
 */

import React from 'react';
import {View, StyleSheet, DimensionValue} from 'react-native';

interface Props {
  progress: number;
  color: string;
}

const ProgressBar: React.FC<Props> = ({progress, color}) => {
  const width = `${String(progress * 100)}%` as DimensionValue;

  return (
    <View style={styles.container}>
      <View style={[styles.bar, {width, backgroundColor: color}]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 3,
    width: '100%',
    backgroundColor: 'transparent',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  bar: {
    height: '100%',
    borderRadius: 2,
  },
});

export default ProgressBar;
