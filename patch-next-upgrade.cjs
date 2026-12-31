// CVE-2026-44578: Next.js forwarded WebSocket upgrade requests without checking that one of the
// app's own rewrites had asked for it, so a visitor could make the server reach other services,
// also on the private network. This puts the check from the fixed releases (15.5.16 and 16.2.5)
// into the Next.js this image ships.
// Usage: node patch-next-upgrade.cjs DIR   (every copy of Next.js below DIR is changed)
// Each edit must match exactly once in every copy, or the image build stops.
const fs = require("fs");
const path = require("path");
const root = process.argv[2];
const target = path.join("node_modules", "next", "dist", "server", "lib", "router-server.js");

const found = fs
  .readdirSync(root, { recursive: true })
  .filter((f) => f.endsWith(target))
  .map((f) => path.join(root, f));
const files = [...new Set(found.map((f) => fs.realpathSync(f)))];
if (!files.length) throw new Error(`no Next.js found below ${root}`);

for (const file of files) {
  let code = fs.readFileSync(file, "utf8");
  const edit = (from, to) => {
    if (code.split(from).length !== 2) throw new Error(`not found exactly once in ${file}: ${from}`);
    code = code.replace(from, () => to);
  };
  // resolveRoutes already returns both values in this version.
  const routes = fs.readFileSync(path.join(path.dirname(file), "router-utils", "resolve-routes.js"), "utf8");
  if (!/return \{\s+finished,/.test(routes)) throw new Error(`resolveRoutes doesn't return finished in ${file}`);
  edit("const { matchedOutput, parsedUrl } = await resolveRoutes({", "const { finished, matchedOutput, parsedUrl, statusCode } = await resolveRoutes({");
  edit("if (parsedUrl.protocol) {\n                return await (0, _proxyrequest.proxyRequest)(req, socket, parsedUrl, head);",
    "if (parsedUrl.protocol) {\n                if (!finished || statusCode) return socket.end();\n                return await (0, _proxyrequest.proxyRequest)(req, socket, parsedUrl, head);");
  new (require("vm").Script)(`(function(exports,require,module){${code}\n})`); // throws if it no longer parses
  fs.writeFileSync(file, code);
  console.log(`patched ${file}`);
}
