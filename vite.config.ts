import { configDefaults, defineConfig } from "vitest/config";
import dts from "vite-plugin-dts";
import tsconfigPaths from "vite-tsconfig-paths";
import pkg from "./package.json";
import { DATASET_FETCH_BUDGET_MS } from "./src/experiments/evaluation/loaders/decompress";

const isCliBuild = process.env.BUILD_TARGET === "cli";
const isCI = process.env.CI === "true";

// Time a test is allowed for its own work, on top of any dataset download it has to make
const TEST_WORK_MS = 30_000;
// Experiment and integration tests download datasets the CI cache does not hold, so their limit covers the loader's whole retry budget
const DOWNLOADING_TEST_TIMEOUT_MS = DATASET_FETCH_BUDGET_MS + TEST_WORK_MS;

// linqs-data.soe.ucsc.edu (the Cora and CiteSeer host) has sent the wrong intermediate since its certificate was reissued on 2026-11-13: the chain carries InCommon RSA Server CA 2, but the leaf is issued by SSL.com TLS Issuing RSA CA R1. Node does not fetch missing intermediates (unlike curl and browsers), so every fetch fails with UNABLE_TO_VERIFY_LEAF_SIGNATURE. The correct intermediate, which chains to a root Node already trusts, is committed and added to the trust store here, before vitest starts its workers, because Node reads NODE_EXTRA_CA_CERTS only at process start. Remove this once the host serves the right chain.
if (process.env.VITEST && process.env.NODE_EXTRA_CA_CERTS === undefined) {
	process.env.NODE_EXTRA_CA_CERTS = new URL("src/experiments/evaluation/fixtures/certificates/ssl-com-tls-issuing-rsa-ca-r1.pem", import.meta.url).pathname;
}

export default defineConfig({
	define: {
		__VERSION__: JSON.stringify(pkg.version),
	},
	// Use cacheDir only for Vitest, not for build
	cacheDir: process.env.VITEST ? "node_modules/.vitest" : undefined,
	plugins: isCliBuild
		? []
		: [
				dts({
					include: ["src/**/*"],
					exclude: ["src/cli.ts", "**/*.diagnostic.test.ts", "**/*.test.ts", "src/**/__tests__/**"],
					outDir: "dist",
					rollupTypes: true,
				}),
			],
	build: isCliBuild
		? {
				// CLI build: ESM only
				lib: {
					entry: "src/cli.ts",
					fileName: () => "cli.js",
					formats: ["es"],
				},
				outDir: "dist",
				emptyOutDir: false,
				target: "node18",
				modulePreload: false,
				rollupOptions: {
					external: (id: string) => id.startsWith("node:") || id.startsWith("ppef"),
				},
			}
		: {
				// Library build: ES, CJS, UMD
				lib: {
					entry: "src/index.ts",
					name: "GraphBox",
					fileName: (format) => {
						const extensions: Record<string, string> = {
							es: "index.js",
							cjs: "index.cjs",
							umd: "index.umd.js",
						};
						return extensions[format] ?? `index.${format}.js`;
					},
					formats: ["es", "cjs", "umd"],
				},
				outDir: "dist",
				emptyOutDir: true,
				target: "ES2022",
				modulePreload: false,
				rollupOptions: {
					// Externalize Node.js modules for browser compatibility
					external: (id: string) =>
						id.startsWith("node:") ||
						id.startsWith("ppef") ||
						id.includes("/experiments/evaluation/fixtures/") ||
						id.includes("/experiments/evaluation/loaders/"),
				},
			},
	test: {
		globals: true,
		environment: "node",
		fileParallelism: false,
		testTimeout: 30000,
		exclude: ["node_modules", "dist"],
		coverage: {
			provider: "v8",
			reporter: isCI ? ["text", "json", "html"] : ["text"],
			include: ["src/**/*.ts"],
			exclude: [
				"src/**/*.test.ts",
				"src/**/*.spec.ts",
				"src/**/fixtures/**",
				// CLI orchestration, SUT registration, and manual research-runner infrastructure -- consumed only by the CLI binary and standalone scripts/*.ts entry points (scripts/run-tap.ts and siblings), never by the automated test suite. Confirmed via a zero-consumer sweep across src/**/*.test.ts before excluding: unit-testing thin CLI wrappers and static claim/table config would add coverage-gate noise without exercising anything the library-level tests don't already cover through the functions these files call.
				"src/cli-commands/**",
				"src/domain/**",
				"src/experiments/experiments/**",
				"src/registries/**",
				"src/suts/**",
			],
			// Coverage thresholds — set just below current actuals to prevent regressions
			thresholds: {
				lines: 70,
				functions: 70,
				branches: 65,
				statements: 70,
			},
		},
		projects: [
			{
				plugins: [tsconfigPaths()],
				test: {
					name: "exp",
					include: ["src/**/*.exp.*.test.ts"],
					testTimeout: DOWNLOADING_TEST_TIMEOUT_MS,
				},
			},
			{
				plugins: [tsconfigPaths()],
				test: {
					name: "unit",
					include: ["src/**/*.unit.test.ts", "src/**/*.integration.test.ts"],
					// `*.exp.integration.test.ts` also matches the include above, so without this exclude every experiment test file ran twice, once per project, which doubled the cost of the slowest shard.
					exclude: [...configDefaults.exclude, "src/**/*.exp.*.test.ts"],
					testTimeout: DOWNLOADING_TEST_TIMEOUT_MS,
				},
			},
		],
	},
});
