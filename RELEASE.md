# Releasing Penny Dreadful

The shape is Air Bladder's: work on `dev`, release from `master`, tag on Gitea,
let the mirror carry the tag to GitHub, let GitHub Actions build and publish.

**Never create a tag or a release on GitHub.** The Gitea → GitHub push mirror
force-syncs refs and prunes anything that exists only on GitHub, which turns a
GitHub-made release into a draft in silence.

## One tag, two flavors

The repo builds two packages from the same source: the mini-game module
(`module.json`, entry `module/penny-dreadful-module.js`), which is the package
listed on foundryvtt.com, and the system (`system.json`). `npm run release`
bumps the version in **both** manifests, and the one tag builds one GitHub
release carrying module.json + module.zip and system.json + system.zip.

## Procedure

1. On `dev`: write the notes under `## X.Y.Z` in `CHANGELOG.md` and commit them.
   Preview the release body:

   ```
   npm run release X.Y.Z -- --dry-run
   ```

2. Run the gates: `npm run check` and `npm run build:packs` (Foundry stopped),
   then the three suites: `npm run dev:smoke` (the system), `dev:smoke-module`
   (the module, in a world of another system) and `dev:detach`. Load the system
   once on the dev server.

3. Merge and cut:

   ```
   git checkout master && git pull && git merge dev
   npm run release X.Y.Z
   ```

   This bumps both manifests, commits `Release X.Y.Z`, creates an annotated tag
   whose body is the changelog section, and pushes branch and tag to `origin`
   (Gitea) atomically.

4. The mirror syncs on push. Confirm the tag reached GitHub:

   ```
   git ls-remote --tags github refs/tags/X.Y.Z
   ```

5. The "Release Creation" workflow runs on the tag and attaches `module.json`,
   `module.zip`, `system.json` and `system.zip`. Verify anonymously:

   ```
   curl -sI https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/latest/download/module.json
   curl -sI https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/latest/download/system.json
   ```

   If the workflow did not fire, run it from the Actions tab with the tag.

6. Sync `dev`, or the next merge conflicts on the version bump:

   ```
   git checkout dev && git merge master && git push origin dev
   ```

7. Test the release as a player gets it, both flavors. The test app
   (http://192.168.30.125:30001) installs from the manifests, not from git:

   - System: Setup → Game Systems → **Update** (or, on a fresh app, Install
     System with the system manifest URL above). Load a Penny Dreadful world.
   - Module: Setup → Add-on Modules → **Update** (or Install Module with the
     module manifest URL above). Enable it in a world of **another** system,
     start the mini-game from the coin and flip once.

   Check that both read X.Y.Z in Setup.

8. List the version on foundryvtt.com (the module only; the system is not
   listed). The first time, there is no package page yet: submit the module
   with the Package Submission Form (https://foundryvtt.com/creators/submit/)
   and wait for Foundry's review. Once it is approved, add each version in the
   package's admin page (https://foundryvtt.com/me/packages/) with the
   **per-tag** manifest, not the latest one:

   ```
   https://github.com/domfortunato/penny-dreadful-foundryvtt/releases/download/X.Y.Z/module.json
   ```

   with the compatibility module.json declares. Each listed version keeps its
   own manifest URL; a "latest" URL there would make every older version
   install the newest one.

## Redoing a version

```
git tag -d X.Y.Z && git push origin :refs/tags/X.Y.Z
```

then fix, and cut again.
