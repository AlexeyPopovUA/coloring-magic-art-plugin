import { readFileSync } from "node:fs";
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

if (errors.length > 0) {
  for (const error of errors) {
    console.error(error);
  }
  process.exit(1);
}

console.log(
  "Validated .cursor-plugin/plugin.json against the Cursor plugin schema and checked mcp.json.",
);
