const path = require('path');

module.exports = {
  entry: {
    'background/serviceWorker': './src/background/serviceWorker.ts',
    'content/content': './src/content/content.ts',
    'popup/popup': './src/popup/popup.ts'
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
    ],
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
  },
  output: {
    filename: '[name].js',
    path: path.resolve(__dirname, 'dist'),
    clean: true, // Cleans the dist folder before each build
  },
};
