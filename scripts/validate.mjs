import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import addFormats from "ajv-formats";

// Snapshot of the Cursor plugin manifest schema:
// https://github.com/cursor/plugins/blob/main/schemas/plugin.schema.json
// $id https://cursor.com/schemas/cursor-plugin/plugin.json
// Cursor plugin mcp.json has no separate schema that accepts "type": "http"
// (the Agent Plugins mcp schema requires "streamable-http"). This script
// checks that file's structure directly.

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function fail(message) {
  errors.push(message);
}

function readJson(relativePath) {
  try {
    return JSON.parse(readFileSync(resolve(root, relativePath), "utf8"));
  } catch (error) {
    fail(`${relativePath}: ${error.message}`);
    return null;
  }
}

const schema = readJson("schemas/cursor-plugin.schema.json");
const manifest = readJson(".cursor-plugin/plugin.json");
const mcp = readJson("mcp.json");

if (schema?.$id !== "https://cursor.com/schemas/cursor-plugin/plugin.json") {
  fail("schemas/cursor-plugin.schema.json is not the Cursor plugin manifest schema");
}

if (schema && manifest) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  if (!validate(manifest)) {
    for (const error of validate.errors ?? []) {
      const extra =
        error.keyword === "additionalProperties"
          ? ` (${error.params.additionalProperty})`
          : "";
      fail(
        `.cursor-plugin/plugin.json ${error.instancePath || "/"}: ${error.message}${extra}`,
      );
    }
  }

  if (manifest.mcpServers !== "./mcp.json") {
    fail('plugin.json mcpServers must be "./mcp.json"');
  }

  if (typeof manifest.logo === "string") {
    let logo;
    try {
      logo = readFileSync(resolve(root, manifest.logo));
    } catch (error) {
      fail(`logo ${manifest.logo} could not be read: ${error.message}`);
    }
    if (logo) {
      const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      const isPng =
        logo.subarray(0, 8).equals(pngSignature) &&
        logo.subarray(12, 16).toString("ascii") === "IHDR";
      if (!isPng) {
        fail(`${manifest.logo} is not a PNG`);
      } else {
        const width = logo.readUInt32BE(16);
        const height = logo.readUInt32BE(20);
        if (width !== height || width < 256) {
          fail(
            `${manifest.logo} is ${width}x${height}; expected a square PNG at least 256x256`,
          );
        }
      }
    }
  }
}

if (mcp) {
  const server = mcp.mcpServers?.["coloring-magic"];
  if (!server) {
    fail("mcp.json is missing mcpServers.coloring-magic");
  } else {
    if (server.type !== "http") {
      fail(`mcp.json coloring-magic type is ${String(server.type)}, expected "http"`);
    }
    if (server.url !== "https://coloringmagic.art/mcp") {
      fail(`mcp.json URL is ${String(server.url)}`);
    }
    for (const key of Object.keys(server)) {
      if (key !== "type" && key !== "url") {
        fail(`mcp.json coloring-magic has unexpected field "${key}"`);
      }
    }
  }
  if (
    /bearer|api[_-]?key|secret|token|password|authorization/i.test(
      JSON.stringify(mcp),
    )
  ) {
    fail("mcp.json contains a credential-like field or value");
  }
}

const skillPath = "skills/coloring-books/SKILL.md";
try {
  const skill = readFileSync(resolve(root, skillPath), "utf8");
  if (!skill.startsWith("---\n")) {
    fail(`${skillPath} is missing YAML frontmatter`);
  } else {
    const end = skill.indexOf("\n---", 4);
    const frontmatter = end === -1 ? "" : skill.slice(4, end);
    if (!/^name:\s*coloring-books\s*$/m.test(frontmatter)) {
      fail(`${skillPath} name must be coloring-books`);
    }
    if (!/^description:\s*(?:>|[>|]?[^\s])/m.test(frontmatter)) {
      fail(`${skillPath} is missing a description`);
    }
  }
} catch (error) {
  fail(`${skillPath}: ${error.message}`);
}

function assertSquareSvg(relativePath) {
  try {
    const svg = readFileSync(resolve(root, relativePath), "utf8");
    if (!/<svg\b/.test(svg) || !/viewBox="0 0 (\d+(?:\.\d+)?) \1"/.test(svg)) {
      fail(`${relativePath} must be a square SVG`);
    }
  } catch (error) {
    fail(`${relativePath}: ${error.message}`);
  }
}

assertSquareSvg("assets/logo.svg");
assertSquareSvg("assets/logo-plate.svg");

try {
  const plate = readFileSync(resolve(root, "assets/logo-plate.png"));
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const isPng =
    plate.subarray(0, 8).equals(pngSignature) &&
    plate.subarray(12, 16).toString("ascii") === "IHDR";
  if (!isPng) {
    fail("assets/logo-plate.png is not a PNG");
  } else {
    const width = plate.readUInt32BE(16);
    const height = plate.readUInt32BE(20);
    const colorType = plate[25];
    if (width !== height || width < 512) {
      fail(
        `assets/logo-plate.png is ${width}x${height}; expected a square PNG at least 512x512`,
      );
    }
    if (colorType === 4 || colorType === 6) {
      fail("assets/logo-plate.png includes an alpha channel");
    }
  }
} catch (error) {
  fail(`assets/logo-plate.png: ${error.message}`);
}

const openaiMcp = readJson("openai/mcp.json");
const openAiSchema =
  "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json";
const mcpUrl = "https://coloringmagic.art/mcp"; // pragma: allowlist secret

function assertHttpsUrl(value, label) {
  if (typeof value !== "string" || !value.startsWith("https://")) {
    fail(`${label} must be an https:// URL`);
  }
}

function openAiHasCredentialLeak(value, key) {
  const safeOAuthKeys = new Set([
    "authorizationUrl",
    "tokenUrl",
    "registrationUrl",
    "url",
    "$schema",
  ]);
  if (key === "headers") {
    return true;
  }
  if (/^(api[_-]?key|client[_-]?secret|secret|password|bearer)$/i.test(key)) {
    return true;
  }
  if (typeof value === "string" && !safeOAuthKeys.has(key)) {
    if (/^bearer\s+/i.test(value)) {
      return true;
    }
    if (/sk-[a-z0-9]/i.test(value)) {
      return true;
    }
  }
  return false;
}

function walkOpenAiForLeaks(node, path = "openai/mcp.json") {
  if (node === null || typeof node !== "object") {
    return;
  }
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i += 1) {
      walkOpenAiForLeaks(node[i], `${path}[${i}]`);
    }
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    const at = `${path}.${key}`;
    if (openAiHasCredentialLeak(value, key)) {
      fail(`${at} must not contain credentials or headers configuration`);
    }
    walkOpenAiForLeaks(value, at);
  }
}

if (openaiMcp) {
  if (openaiMcp.$schema !== openAiSchema) {
    fail(
      `openai/mcp.json $schema is ${String(openaiMcp.$schema)}, expected ${openAiSchema}`,
    );
  }
  const openAiServer = openaiMcp.mcpServers?.["coloring-magic"];
  if (!openAiServer) {
    fail("openai/mcp.json is missing mcpServers.coloring-magic");
  } else {
    if (openAiServer.type !== "streamable-http") {
      fail(
        `openai/mcp.json coloring-magic type is ${String(openAiServer.type)}, expected "streamable-http"`,
      );
    }
    if (openAiServer.url !== mcpUrl) {
      fail(`openai/mcp.json URL is ${String(openAiServer.url)}, expected ${mcpUrl}`);
    }
    if ("headers" in openAiServer) {
      fail("openai/mcp.json coloring-magic must not define headers");
    }
    const auth = openAiServer.extensions?.["com.openai"]?.auth;
    if (!auth || auth.type !== "oauth") {
      fail('openai/mcp.json extensions.com.openai.auth.type must be "oauth"');
    } else {
      assertHttpsUrl(auth.authorizationUrl, "openai/mcp.json authorizationUrl");
      assertHttpsUrl(auth.tokenUrl, "openai/mcp.json tokenUrl");
      assertHttpsUrl(auth.registrationUrl, "openai/mcp.json registrationUrl");
      const client = auth.client;
      if (!client || client.mode !== "dcr") {
        fail('openai/mcp.json auth.client.mode must be "dcr"');
      }
      if (client && Object.keys(client).length !== 1) {
        fail("openai/mcp.json auth.client must contain only mode");
      }
    }
  }
  walkOpenAiForLeaks(openaiMcp);
}

const openAiPluginSchema =
  "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
const openaiPlugin = readJson("openai/plugin.json");

function resolveRepoRelativePath(relativePath) {
  const normalized = String(relativePath).replace(/^\.\//, "");
  return resolve(root, normalized);
}

function assertPublicHttpsUrl(value, label) {
  if (typeof value !== "string" || !value.startsWith("https://")) {
    fail(`${label} must be an https:// URL`);
    return;
  }
  if (value.includes("[REDACTED]")) {
    fail(`${label} must not contain the [REDACTED] placeholder`);
  }
}

function assertRepoAssetPath(relativePath, label) {
  if (typeof relativePath !== "string" || relativePath.length === 0) {
    fail(`${label} must be a non-empty path string`);
    return;
  }
  try {
    const stat = statSync(resolveRepoRelativePath(relativePath));
    if (!stat.isFile()) {
      fail(`${label} must point at a file (${relativePath})`);
    }
  } catch (error) {
    fail(`${label} could not be read (${relativePath}): ${error.message}`);
  }
}

if (openaiPlugin) {
  if (openaiPlugin.$schema !== openAiPluginSchema) {
    fail(
      `openai/plugin.json $schema is ${String(openaiPlugin.$schema)}, expected ${openAiPluginSchema}`,
    );
  }
  if (openaiPlugin.name !== "coloring-magic-art") {
    fail(`openai/plugin.json name must be "coloring-magic-art"`);
  }
  assertPublicHttpsUrl(openaiPlugin.author?.url, "openai/plugin.json author.url");
  assertPublicHttpsUrl(openaiPlugin.homepage, "openai/plugin.json homepage");
  const iface = openaiPlugin.extensions?.["com.openai"]?.interface;
  if (!iface) {
    fail("openai/plugin.json extensions.com.openai.interface is required");
  } else {
    for (const key of [
      "websiteURL",
      "supportURL",
      "privacyPolicyURL",
      "termsOfServiceURL",
    ]) {
      assertPublicHttpsUrl(iface[key], `openai/plugin.json interface.${key}`);
    }
    for (const key of [
      "composerIcon",
      "composerIconDark",
      "logo",
      "logoDark",
    ]) {
      assertRepoAssetPath(iface[key], `openai/plugin.json interface.${key}`);
    }
  }
  const positive =
    openaiPlugin.extensions?.["com.openai"]?.review?.test_cases?.positive;
  if (!Array.isArray(positive) || positive.length < 1) {
    fail("openai/plugin.json review.test_cases.positive must be a non-empty array");
  }
  walkOpenAiForLeaks(openaiPlugin, "openai/plugin.json");
}

const reviewCasesPath = "openai/review-test-cases.md";
try {
  const reviewStat = statSync(resolve(root, reviewCasesPath));
  if (!reviewStat.isFile() || reviewStat.size === 0) {
    fail(`${reviewCasesPath} must exist and be non-empty`);
  }
} catch (error) {
  fail(`${reviewCasesPath}: ${error.message}`);
}

const semverPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/;
const geminiExtensionNamePattern = /^[a-z0-9-]+$/;

const geminiExtension = readJson("gemini-extension.json");

if (geminiExtension) {
  if (
    typeof geminiExtension.name !== "string" ||
    !geminiExtensionNamePattern.test(geminiExtension.name)
  ) {
    fail(
      'gemini-extension.json name must match /^[a-z0-9-]+$/ (got ' +
        `${String(geminiExtension.name)})`,
    );
  }
  if (
    typeof geminiExtension.version !== "string" ||
    !semverPattern.test(geminiExtension.version)
  ) {
    fail(`gemini-extension.json version must be valid semver`);
  }
  if (
    typeof geminiExtension.description !== "string" ||
    geminiExtension.description.trim().length === 0
  ) {
    fail("gemini-extension.json description must be a non-empty string");
  }
  if (typeof geminiExtension.contextFileName === "string") {
    try {
      const contextStat = statSync(
        resolve(root, geminiExtension.contextFileName),
      );
      if (!contextStat.isFile()) {
        fail(
          `gemini-extension.json contextFileName must point at a file (${geminiExtension.contextFileName})`,
        );
      }
    } catch (error) {
      fail(
        `gemini-extension.json contextFileName could not be read (${geminiExtension.contextFileName}): ${error.message}`,
      );
    }
  }
  const geminiServers = geminiExtension.mcpServers;
  if (
    !geminiServers ||
    typeof geminiServers !== "object" ||
    Array.isArray(geminiServers) ||
    Object.keys(geminiServers).length === 0
  ) {
    fail("gemini-extension.json mcpServers must be a non-empty object");
  } else {
    for (const [serverName, server] of Object.entries(geminiServers)) {
      const label = `gemini-extension.json mcpServers.${serverName}`;
      if (!server || typeof server !== "object" || Array.isArray(server)) {
        fail(`${label} must be an object`);
        continue;
      }
      if ("httpUrl" in server) {
        fail(
          `${label} must not use deprecated httpUrl; use url with type "http"`,
        );
      }
      if ("trust" in server) {
        fail(`${label} must not set trust`);
      }
      if (server.type !== "http") {
        fail(`${label} type is ${String(server.type)}, expected "http"`);
      }
      if (server.url !== mcpUrl) {
        fail(`${label} URL is ${String(server.url)}, expected ${mcpUrl}`);
      }
      assertHttpsUrl(server.url, `${label} url`);
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(error);
  }
  process.exit(1);
}

console.log(
  "Validated .cursor-plugin/plugin.json, root mcp.json, gemini-extension.json, openai/plugin.json, and other openai/ submission artifacts.",
);
