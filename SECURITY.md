# Security policy

## Report a vulnerability privately

Please **do not** open a public issue for security problems.

Use GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Describe the affected feature, browser and steps to reproduce.

What to include:

- the URL or component affected;
- what an attacker could do;
- minimal steps or a small proof of concept;
- whether the issue involves saved projects, share links, imported files or exported files.

Never include real customer data, private drawings or live credentials. If you need to share a sensitive file, ask us in the private report how to proceed.

## Scope

CreaseOS is a static, client-side browser application. There is no CreaseOS account system, server database or upload service. The main security areas are:

- exported static site assets and the showcase page;
- browser-side imports (`.creaseos.json`, DXF/SVG/CF2, images, CSV);
- share links that store project data in the URL fragment;
- third-party libraries used by the application.

## Supported versions

| Version | Supported |
| --- | --- |
| `main` / latest `v1.x` | Yes |
| Older releases | No |

We aim to acknowledge valid reports within a few days and will coordinate disclosure after a fix is available. Please give us a reasonable chance to release a fix before publishing details.
