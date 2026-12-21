const path = require("path");
const nodeExternals = require("webpack-node-externals");

const pageSchemaEntry = path.resolve(__dirname, "../../packages/page-schema/src/index.ts");

module.exports = function (options) {
  return {
    ...options,
    resolve: {
      ...options.resolve,
      alias: {
        ...(options.resolve?.alias ?? {}),
        "@ai-admin/page-schema": pageSchemaEntry,
      },
    },
    externals: [
      nodeExternals({
        allowlist: [/^@ai-admin\//],
      }),
    ],
  };
};
