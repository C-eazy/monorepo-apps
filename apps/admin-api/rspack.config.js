const path = require("path");
const nodeExternals = require("webpack-node-externals");

const authKitEntry = path.resolve(__dirname, "../../packages/auth-kit/src/index.ts");

module.exports = function (options) {
  return {
    ...options,
    resolve: {
      ...options.resolve,
      alias: {
        ...(options.resolve?.alias ?? {}),
        "@ai-admin/auth-kit": authKitEntry,
      },
    },
    externals: [
      nodeExternals({
        allowlist: [/^@ai-admin\//],
      }),
    ],
  };
};
