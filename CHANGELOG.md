# Changelog

## 0.2.0 - 2026-04-24

- Documented optional TLS certificate fingerprint checks.
- Disabled TLS `securityInfo` collection by default because Chrome requires the `WebRequestSecurityInfo` developer flag.
- Kept DNS monitoring active when TLS certificate details are unavailable.
- Handled stale tab events so closed tabs do not leave service worker errors.
- Added popup copy for TLS fingerprint availability.

## 0.1.0 - 2026-04-23

- Added local-only DNS monitoring for user-selected domain families.
- Added trusted baselines for individual hosts.
- Added DNS snapshot checks for `A`, `AAAA`, `NS`, and `CNAME` records.
- Added popup status, change history, and on-page warnings.
