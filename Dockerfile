# upgrade: github calcom/cal.diy
# v6.2.0 is the last image Cal.com published, so its security fixes are made here.
# Only for its node binary, see below.
FROM node:22.24.0-bookworm-slim AS node

FROM calcom/cal.com:v6.2.0
# The image ships Node 20.20.0. Node 20 is end-of-life and has a memory corruption in its
# Brotli decoder (CVE-2026-111497). Cal.com's open-source code has since moved to Node 22, so
# the official 22 binary replaces it (same Debian release, same libraries).
COPY --from=node /usr/local/bin/node /usr/local/bin/node
ENV NODE_VERSION=22.24.0
RUN ! ldd /usr/local/bin/node | grep "not found" \
	&& node -e 'const [a, b, c] = process.versions.node.split(".").map(Number); \
		if (a !== 22 || b * 1e3 + c < 23004) throw new Error("Node " + process.version + " is not a fixed 22.x")'
# Stops the social-image route from fetching any address a visitor names.
COPY patch-social-image.cjs /tmp/
RUN node /tmp/patch-social-image.cjs && rm /tmp/patch-social-image.cjs
# v6.2.0 has Next.js 16.1.5; CVE-2026-44578 is fixed in 16.2.5.
COPY patch-next-upgrade.cjs /tmp/
RUN node /tmp/patch-next-upgrade.cjs /calcom && rm /tmp/patch-next-upgrade.cjs
