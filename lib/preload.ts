import { plugin } from "bun";

// `server-only` throws unless an RSC bundler resolves it. Workers are plain Bun
// processes, so stub it to an empty module.
plugin({
  name: "server-only-stub",
  setup(build) {
    build.module("server-only", () => ({ contents: "", loader: "js" }));
  },
});
