// Obsidian's own lint rules, the ones its community plugin review runs.
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";
import { builtinModules } from "node:module";

export default defineConfig([
	// Build output and Node scripts, not plugin code.
	globalIgnores([
		"node_modules",
		"main.js",
		"esbuild.config.mjs",
		"version-bump.mjs",
		"vitest.config.mjs",
		"stylelint.config.mjs",
		"scripts",
		
	]),
	...obsidianmd.configs.recommended,
	{
		languageOptions: {
			parserOptions: {
				projectService: { allowDefaultProject: ["eslint.config.mjs"] },
			},
		},
	},
	// The community review rejects any import of Node's modules, types included: Node
	// isn't there on mobile. Desktop-only code loads them at run time and describes
	// the parts it uses itself (src/backup/node.ts).
	{
		files: ["main.ts", "src/**/*.ts"],
		rules: {
			"@typescript-eslint/no-restricted-imports": [
				"error",
				{
					paths: [...builtinModules, ...builtinModules.map((m) => `node:${m}`), "electron"].map((name) => ({
						name,
						message: "Node and Electron aren't available on mobile. Load it at run time on desktop only.",
					})),
				},
			],
			// The review asks for Obsidian's helpers on any window's document, which its own
			// rule here only does for the main one's.
			"no-restricted-syntax": [
				"error",
				{ selector: "CallExpression[callee.property.name='createElement']", message: "Use createEl, createDiv, createSpan or createFragment." },
			],
		},
	},
]);
