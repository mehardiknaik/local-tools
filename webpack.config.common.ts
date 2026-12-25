import { Configuration, ProvidePlugin, WebpackPluginInstance } from 'webpack';
import { merge } from 'webpack-merge';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import CopyWebpackPlugin from 'copy-webpack-plugin';
import DotenvWebpackPlugin from 'dotenv-webpack';
import ProgressBarPlugin from 'progress-bar-webpack-plugin';
import ConfigWebpackPlugin from './scripts/ConfigWebpackPlugin';
import path from 'path';
import pkg from './package.json';
import './scripts/loadEnv';

/** Path the site is served from. Always ends with '/'. */
export const PUBLIC_URL = (process.env.PUBLIC_URL || '/').replace(/\/?$/, '/');

/** Settings shared by the browser build and the Node prerender build. */
export const sharedConfig: Configuration = {
  module: {
    rules: [
      {
        test: /\.(ts|tsx|js|jsx|mjs|cjs)$/i,
        use: 'babel-loader'
      }
    ]
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js', '.jsx'],
    alias: {
      '@': path.resolve(__dirname, './src'),

    }
  },
  plugins: [
    new ProvidePlugin({
      React: 'react'
    }),
    new DotenvWebpackPlugin({
      defaults: true,
      allowEmptyValues: true,
      safe: true,
      systemvars: true
    })
  ]
};

const clientConfig: Configuration = {
  name: 'client',
  entry: { app: './src/index.tsx' },
  target: ['web', 'es2020'],
  output: {
    // Absolute public path so assets resolve from nested routes.
    publicPath: PUBLIC_URL
  },
  optimization: {
    splitChunks: {
      chunks: 'all',
      minSize: 10000,
      cacheGroups: {
        common: {
          chunks: 'all',
          minChunks: 2,
          priority: -10,
          reuseExistingChunk: true,
          enforce: true
        },
        vendor: {
          test: /[\\/]node_modules[\\/]/,
          chunks: 'all',
          priority: 10,
          reuseExistingChunk: true,
          name(module) {
            const match = module.context?.match(
              /[\\/]node_modules[\\/](.*?)([\\/]|$)/
            );

            const packageName = match?.[1]?.replace('@', '');

            return `npm.${packageName}`;
          }
        }
      }
    },
  },

  plugins: [
    new HtmlWebpackPlugin({
      template: './src/index.html',
      inject: true,
      templateParameters: {
        __BUILD_DATE__: new Date().toISOString(),
        title: pkg.name,
        publicUrl: PUBLIC_URL
      },
      // Page-specific SEO tags (title, description, canonical, Open Graph,
      // Twitter, JSON-LD) come from <Seo /> and are written by scripts/prerender.ts.
      meta: {
        viewport: 'width=device-width, initial-scale=1.0',
        "color-scheme": 'light dark',
        "application-name": pkg.name,
        "format-detection": 'telephone=no',
        "theme-color": '#eaddff'
      },
      minify: {
        collapseWhitespace: true,
        removeComments: true,
        removeRedundantAttributes: true,
        removeEmptyAttributes: true,
        minifyCSS: true,
        minifyJS: true
      },
    }),
    new CopyWebpackPlugin({
      patterns: [{ from: 'public' }]
    }),
    new ProgressBarPlugin() as unknown as WebpackPluginInstance,
    new ConfigWebpackPlugin({
      input: './src/config.ts',
      outputFileName: 'config.js'
    })
  ]
};

export default merge(sharedConfig, clientConfig);
