import path from 'path';
import { Configuration, DefinePlugin, optimize } from 'webpack';
import TerserPlugin from 'terser-webpack-plugin';
import MiniCssExtractPlugin from 'mini-css-extract-plugin';
import CssMinimizerPlugin from 'css-minimizer-webpack-plugin';
import merge from 'webpack-merge';
import { RsdoctorWebpackPlugin } from "@rsdoctor/webpack-plugin"
import commonConfig, { PUBLIC_URL, sharedConfig } from './webpack.config.common';
import WebpackObfuscator from 'webpack-obfuscator';
import pkg from './package.json';
import './scripts/loadEnv';

process.env.BABEL_ENV = 'production';
const SEPERATE_FOLDERS = process.env.SEPERATE_FOLDERS === 'true' ? true : false;
const WEBPACK_OBFUSCATOR = process.env.WEBPACK_OBFUSCATOR === 'true' ? true : false;

/** Loaders and globals shared by the browser and prerender builds. */
const prodShared: Configuration = {
  mode: 'production',
  module: {
    rules: [
      {
        test: /\.(woff|woff2|eot|ttf|otf)$/i,
        type: 'asset/resource',
        generator: {
          filename: `${SEPERATE_FOLDERS ? 'fonts/' : ''}[name].[hash:5][ext]`
        }
      },
      {
        test: /\.(png|jpe?g|gif|svg|webp)$/i,
        oneOf: [
          // 1. Force inline as base64 data URI (?inline)
          {
            resourceQuery: /inline/,
            type: 'asset/inline',
          },
          // 2. Import raw source code as a string (?raw)
          {
            resourceQuery: /raw/,
            type: 'asset/source',
          },
          // 3. Force separate file URL, bypassing size limit (?url or ?no-inline)
          {
            resourceQuery: /(url|no-inline)/,
            type: 'asset/resource',
            generator: {
              filename: `${SEPERATE_FOLDERS ? 'images/' : ''}[name].[hash:5][ext]`
            },
          },
          // 4. Import SVGs as React components (?react) - requires @svgr/webpack
          {
            test: /\.svg$/i,
            resourceQuery: /react/,
            use: ['@svgr/webpack'],
          },
          // 5. Default fallback: auto-inline if smaller than 4KB, otherwise emit file
          {
            type: 'asset/resource',
            parser: {
              dataUrlCondition: {
                maxSize: 4 * 1024, // 4 KiB (matches Vite's default)
              },
            },
            generator: {
              filename: `${SEPERATE_FOLDERS ? 'images/' : ''}[name].[hash:5][ext]`
            }
          }
        ]
      },
      {
        test: /\.module\.(css|s[ac]ss)$/,
        use: [
          MiniCssExtractPlugin.loader,
          {
            loader: 'css-loader',
            options: {
              modules: {
                namedExport: false,
                localIdentName: '[hash:5]',
                exportLocalsConvention: 'camelCase'
              }
            }
          },
          "sass-loader"
        ]
      },
      {
        test: /\.(css|s[ac]ss)$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader', "sass-loader"],
        exclude: /\.module\.(css|scss)$/
      }
    ]
  },
  plugins: [
    new DefinePlugin({
      __DEV__: JSON.stringify(false),
      __PROD__: JSON.stringify(true),
      __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
      __VERSION__: JSON.stringify(pkg.version),
      __REACT_DEVTOOLS_GLOBAL_HOOK__: JSON.stringify(false)
    })
  ]
};

const clientConfig: Configuration = {
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].[chunkhash].js',
    chunkFilename: `${SEPERATE_FOLDERS ? 'chunk/' : ''}[name].[chunkhash].js`,
    hashDigestLength: 7,
    clean: true
  },
  // CSS is split per chunk: each lazy page ships its own CSS file, loaded with it.
  // Prerendered pages inline the rules they use (scripts/prerender.ts), so they are
  // styled before their page chunk loads.
  optimization: {
    minimize: true,
    minimizer: [
      new TerserPlugin({
        exclude: [/config\.js$/],
        extractComments: false,
        terserOptions: {
          ecma: 5,
          compress: {
            ecma: 5,
            passes: 2,
            drop_debugger: true,
            dead_code: true,
            unused: true,
            keep_fargs: false,
            hoist_props: true,
            collapse_vars: true,
            reduce_vars: true
          },
          mangle: true,
          format: {
            comments: false
          }
        }
      }),
      new CssMinimizerPlugin()
    ],
    usedExports: true,
    sideEffects: true,
    providedExports: true,
    innerGraph: true,
    concatenateModules: true
  },

  plugins: [
    new MiniCssExtractPlugin({
      filename: '[name].[chunkhash].css',
      chunkFilename: `${SEPERATE_FOLDERS ? 'css/' : ''}[name].[chunkhash].css`
    }),
    new RsdoctorWebpackPlugin({
      disableClientServer: true,
      output: { mode: 'brief' },
      linter: { level: 'Ignore' }
    }),
    WEBPACK_OBFUSCATOR && new WebpackObfuscator({
      compact: true,
      controlFlowFlattening: true,
      controlFlowFlatteningThreshold: 0.4,
      deadCodeInjection: true,
      deadCodeInjectionThreshold: 0.2,
      identifierNamesGenerator: 'hexadecimal',
      rotateStringArray: true,
      selfDefending: true,
      stringArray: true,
      stringArrayThreshold: 0.75,
      stringArrayEncoding: ['rc4']
    }, ['npm.*.js', 'config.js'])
  ]
};

/**
 * Node build of src/entry-server.tsx, used by scripts/prerender.ts to render
 * every route to static HTML. Asset and CSS-module names match the client build.
 */
const serverConfig: Configuration = {
  name: 'server',
  target: 'node',
  entry: { 'entry-server': './src/entry-server.tsx' },
  output: {
    path: path.resolve(__dirname, '.ssr'),
    filename: '[name].js',
    publicPath: PUBLIC_URL,
    hashDigestLength: 7,
    library: { type: 'commonjs2' },
    clean: true
  },
  externalsType: 'commonjs',
  externals: [/^react(-dom|-router)?(\/.*)?$/],
  optimization: {
    minimize: false,
    splitChunks: false
  },
  plugins: [
    new MiniCssExtractPlugin(),
    new optimize.LimitChunkCountPlugin({ maxChunks: 1 })
  ]
};

export default [
  merge<Partial<Configuration>>(commonConfig, prodShared, clientConfig),
  merge<Partial<Configuration>>(sharedConfig, prodShared, serverConfig)
];
