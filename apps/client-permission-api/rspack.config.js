const { IgnorePlugin } = require("@rspack/core");
const nodeExternals = require("webpack-node-externals");

module.exports = function (options) {
  return {
    ...options,
    externals: [nodeExternals()],
    plugins: [
      ...(options.plugins ?? []),
      new IgnorePlugin({ resourceRegExp: /^@fastify\/static$/ }),
    ],
  };
};
