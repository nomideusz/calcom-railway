// /api/social/og/image draws the picture shown when a booking link is shared. It needs no
// sign-in and downloads whatever address is in ?meetingImage= or ?logoUrl=, so anyone could
// make the server send requests, also to other services on the private network. This edits the
// built route (Cal.com publishes no newer image) so that it only loads what Cal.com itself puts
// there: pictures and app icons from this instance, Google profile pictures and ui-avatars.com
// placeholders. Any other picture is left out and the image is drawn without it.
// Every edit must match exactly once, or the image build stops.
const fs = require("fs");
const dir = "/calcom/apps/web/.next/server/edge/chunks/";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".js") && fs.readFileSync(dir + f, "utf8").includes("meetingImage"));
if (files.length !== 1) throw new Error(`expected one built social-image file, found ${files.length}`);
let code = fs.readFileSync(dir + files[0], "utf8");

function edit(from, to) {
  if (code.split(from).length !== 2) throw new Error(`not found exactly once: ${from}`);
  code = code.replace(from, () => to);
}

// rx is WEBAPP_URL and eO is ZodError in this build. Only paths are allowed on this instance
// that never redirect, because the download follows redirects.
edit(
  "async function rq(t){let{searchParams:r}=t.nextUrl",
  `function ogUrl(u){try{return new URL(u,rx)}catch{return null}}
function ogPicture(u){let x=u&&ogUrl(u);if(!x)return null;
if(x.origin===new URL(rx).origin)return/^\\/(api\\/avatar\\/[^/]+|avatar\\.svg)$/.test(x.pathname)?x.origin+x.pathname:null;
return x.protocol==="https:"&&["lh3.googleusercontent.com","eu.ui-avatars.com"].includes(x.host)?x.href:null}
function ogIcon(u){let x=u&&ogUrl(u);if(x&&x.origin===new URL(rx).origin&&/^\\/(api\\/)?app-store\\//.test(x.pathname))return x.pathname;throw new eO([])}
async function rq(t){let{searchParams:r}=t.nextUrl`,
);
edit('meetingImage:r.get("meetingImage")', 'meetingImage:ogPicture(r.get("meetingImage"))');
edit('logoUrl:r.get("logoUrl")', 'logoUrl:ogIcon(r.get("logoUrl"))');
new Function(code); // throws if the edited file no longer parses
fs.writeFileSync(dir + files[0], code);
console.log(`patched ${files[0]}`);
