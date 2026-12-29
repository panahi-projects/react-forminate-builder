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

Start from a clean, up-to-date `main` branch with the changes to publish. Choose `patch`, `minor` or `major` according to the change. The following commands create a version commit and push it together with its tag. **This triggers public npm publication.**

```sh
npm version patch
git push --atomic origin main "v$(node -p "require('./package.json').version")"
```

The [publish workflow](https://github.com/panahi-projects/react-forminate-builder/actions/workflows/publish.yml) runs for a new stable version tag such as `v0.1.2`. The tag must match `package.json` and point to the tip of `main` when the workflow checks out the source. Pushing a new tag separately on that same commit also triggers publication. After verification passes, GitHub Actions publishes with provenance using npm trusted publishing.

An untagged push to `main` only runs CI. Prerelease tags, tag deletions and GitHub Releases do not trigger publication. You can still create a GitHub Release for release notes.

The final `verify-publication` job checks the exact version on the public registry. If only that check fails, run `npm view react-forminate-builder@0.1.2 version` with the intended version and retry only the failed job. Publishing the same version again is not possible. For authentication failures, check the trusted publisher settings for a matching owner, repository and workflow filename.
