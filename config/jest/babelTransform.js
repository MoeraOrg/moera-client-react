'use strict';

const babelJest = require('babel-jest').default;
const { getBabelOptions } = require('../babel');

module.exports = babelJest.createTransformer({
  ...getBabelOptions(true),
  plugins: [
    require.resolve('@babel/plugin-transform-dynamic-import'),
    require.resolve('@babel/plugin-transform-export-namespace-from'),
    require.resolve('@babel/plugin-transform-modules-commonjs'),
  ],
  babelrc: false,
  configFile: false,
});
