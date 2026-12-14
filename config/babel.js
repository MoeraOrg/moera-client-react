'use strict';

const hasJsxRuntime = process.env.DISABLE_NEW_JSX_TRANSFORM !== 'true';

function getBabelOptions(development) {
  return {
    presets: [
      // The project also imports types using ordinary imports.
      [require.resolve('@babel/preset-typescript'), { onlyRemoveTypeImports: false }],
    ],
    overrides: [
      {
        // JSX parsing conflicts with generic arrow functions in plain TypeScript.
        exclude: /\.[cm]?ts$/,
        presets: [
          [
            require.resolve('@babel/preset-react'),
            { runtime: hasJsxRuntime ? 'automatic' : 'classic', development },
          ],
        ],
      },
    ],
  };
}

module.exports = { getBabelOptions, hasJsxRuntime };
