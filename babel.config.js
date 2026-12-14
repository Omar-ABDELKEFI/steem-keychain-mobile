module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-reanimated/plugin',
      [
        'module-resolver',
        {
          root: ['.'],
          alias: {
            '@/features': './src/features',
            '@/shared': './src/shared',
            '@/services': './src/services',
            '@/config': './src/config',
            '@/navigation': './src/navigation',
            '@/navigators': './src/navigators',
            '@/assets': './src/assets',
            '@/utils': './src/utils',
            '@/store': './src/store',
          },
          extensions: ['.ios.js', '.android.js', '.js', '.json', '.jsx', '.ts', '.tsx'],
        },
      ],
    ],
  };
};
