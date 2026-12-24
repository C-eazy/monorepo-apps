const path = require("path");
const { IgnorePlugin } = require("@rspack/core");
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
    plugins: [
      ...(options.plugins ?? []),
      new IgnorePlugin({ resourceRegExp: /^@fastify\/static$/ }),
    ],
  };
};
