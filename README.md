# DNS Guard

[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
![Chrome Extension](https://img.shields.io/badge/chrome-extension-blue)
![Manifest V3](https://img.shields.io/badge/manifest-v3-orange)
![Local Only](https://img.shields.io/badge/storage-local_only-black)
![Tests](https://img.shields.io/badge/tests-30%20passing-success)

DNS Guard is a local-only Chrome extension that watches for DNS changes on domain families you choose to monitor.

It was built for high-risk sites, especially crypto apps, where DNS hijacks can route users to malicious frontends. DNS Guard stores everything in the browser, compares the current site with the version you previously trusted, and warns when important network details change.

## Why It Exists

Crypto users do not only get tricked by fake domains. Sometimes the real domain changes underneath them.

DNS Guard helps you catch that kind of shift. It does one narrow job: save the network identity you trust, then warn you when the same site starts resolving differently later.

## What It Does

- Monitors only the domain families you explicitly turn on.
- Saves a trusted baseline for each monitored host on your device.
- Compares the current site against that trusted baseline.
- Watches DNS records, including `A`, `AAAA`, `NS`, and `CNAME`.
- Uses extra browser connection signals when Chrome exposes them.
- Shows a popup summary and an on-page warning for meaningful changes.
- Keeps recent trust actions and change history locally.

## What It Does Not Do

- No backend
- No cloud sync
- No shared threat feed
- No automatic monitoring for every crypto site
- No guarantee that a site is safe

DNS Guard is a local warning tool. It helps you notice changes. It does not prove legitimacy.

## How It Works

1. Open a site.
2. Turn on monitoring with `Monitor Domain`. This applies to the registrable domain and its subdomains.
3. Save the current version with `Save as Trusted`.
4. On future visits, DNS Guard compares the current network path with that trusted version.
5. If something important changes, DNS Guard shows:
   - `All Clear`
   - `Take A Look`
   - `Hard Stop`

The trusted version is not created automatically. You must save it yourself.

Pinning a site such as `app.morpho.org` monitors the full `morpho.org` domain family, while trusted baselines stay separate per host.

## Risk Model

DNS Guard scores changes based on what moved:

- IP address changes
- Name server changes
- CNAME route changes
- TLS fingerprint changes, when available

Pinned sites get stricter handling. Sites that match the built-in crypto-sensitive list also get stricter scoring once you decide to monitor them.

## Current Product Scope

This version is intentionally narrow:

- Chrome extension only
- Local storage only
- Opt-in monitoring only
- DNS-first detection

If Chrome does not expose extra connection details, DNS Guard still works in DNS-only mode.

### Optional TLS Fingerprint Signal

DNS Guard can compare the SHA-256 fingerprint of the site's TLS certificate when Chrome exposes that data through the `webRequest` API. This is an extra signal only. DNS monitoring works without it.

Chrome blocks this data by default. To test it locally:

1. Set `ENABLE_TLS_SECURITY_INFO` to `true` in `extension/background/service-worker.js`.
2. Open `chrome://flags/#web-request-security-info`.
3. Enable `Enable SecurityInfo in WebRequest API`.
4. Restart Chrome.
5. Reload DNS Guard from `chrome://extensions`.

Do not ask regular users to do this. The flag is for development and testing, and it may change or disappear in Chrome.

## Installation

1. Clone or download this project.
2. Open `chrome://extensions`.
3. Enable `Developer mode`.
4. Click `Load unpacked`.
5. Select this project folder.

The extension popup is loaded from `extension/popup/popup.html`.

## Demo Flow

1. Open an HTTPS site you care about.
2. Click `Monitor Domain`.
3. Click `Save as Trusted`.
4. Come back later and let DNS Guard compare the site against that saved version.
5. If DNS records or related signals move, review the warning before you connect a wallet or sign anything.

## Usage

1. Visit an HTTPS site.
2. Open the extension popup.
3. Click `Monitor Domain`.
4. Click `Save as Trusted`.
5. Revisit the site later.
6. Review any warning before connecting a wallet, signing a transaction, or using the app.

If you intentionally accept a new state, click `Update Trusted Version`.

## Project Structure

```text
extension/
  background/     Service worker and DNS inspection flow
  content/        In-page warning UI
  popup/          Popup UI

src/lib/
  domain-policy.mjs
  domain-state.mjs
  history.mjs
  risk-engine.mjs
  snapshot-diff.mjs
  tls-capability.mjs
  tls-security.mjs
```

## Development

Install nothing special. The project uses Node's built-in test runner.

Run tests:

```bash
npm test
```

## Why Local-Only

DNS Guard is meant to stay small and predictable.

- Your monitoring list stays in your browser.
- Your trusted versions stay in your browser.
- There is no account system to set up.
- There is no remote database to trust.

## Notes

- DNS lookups use Cloudflare's DNS-over-HTTPS endpoint.
- Only HTTPS pages are supported.
- Monitoring state and trusted versions are stored in `chrome.storage.local`.

## License

MIT. See [LICENSE](./LICENSE).
