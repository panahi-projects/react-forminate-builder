# Publishing react-forminate-builder

## First public version

1. Confirm the package name, author, license terms and version in package.json. Run `npm whoami` to verify the publishing account after `npm login`. Enable two-factor authentication on npm.
2. Push the reviewed commit to main and wait for the [CI workflow](https://github.com/panahi-projects/react-forminate-builder/actions/workflows/ci.yml) to pass. Use a clean checkout of that commit.
3. Run the following commands at the repository root with Node 24. Inspect the dry run for the built JavaScript, declarations, CSS, documentation and notices.

   ```sh
   npm ci
   npm run typecheck
   npm test
   npm run test:browser
   npm run build:demo
   npm publish --dry-run
   ```
4. When ready to make version 0.1.0 public, run `npm publish --access public` and complete npm authentication. Verify with `npm view react-forminate-builder version`. Each version number can be used once.
5. On npm, open the package settings and add a GitHub Actions trusted publisher. Enter owner **panahi-projects**, repository **react-forminate-builder**, workflow **publish.yml**, leave the environment empty and allow **npm publish**. See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

## Subsequent versions

Start from a clean, up-to-date main branch with the changes to release. Choose patch, minor or major according to the change. These commands create and push a version commit and its tag.

```sh
npm version patch
git push origin main --follow-tags
```

After CI passes, create and publish a stable [GitHub Release](https://github.com/panahi-projects/react-forminate-builder/releases/new) for that tag, for example `v0.1.1`. The workflow runs verification again, checks the tag against package.json, then publishes with provenance using GitHub OIDC. A push to main only builds and tests. The release workflow skips prereleases. Skip creating a GitHub Release for an already manually published version.

If a workflow fails, check `npm view react-forminate-builder@0.1.1 version` with the intended version before retrying. Check the trusted publisher settings for a matching owner, repository and workflow filename.
