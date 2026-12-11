module.exports = {
  preset: '@react-native/jest-preset',
  transform: {
    '^.+\\.m?[jt]sx?$': 'babel-jest',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-svg)/)',
  ],
  setupFiles: ['./jest.setup.js'],
};
