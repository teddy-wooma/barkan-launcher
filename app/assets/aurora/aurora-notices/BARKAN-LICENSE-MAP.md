# Barkan Aurora: licenses apply to separate files

The Fabric metadata lists both licenses because this archive contains code and
separately licensed artwork. It does not offer a choice of license for every file
and does not relicense the artwork under GPL.

| Files in this mod and its editable source archive | License |
| --- | --- |
| `kr/barkan/aurora/**/*.class`, `src/main/java/**`, build tooling, metadata, and `assets/barkan_aurora/aurora.vert` / `aurora.frag` | GPL-3.0-only; see `LICENSE-CODE` |
| `assets/barkan_aurora/sky_atlas.png` (also under `src/main/resources/` in the source archive) | CC-BY-NC-SA-4.0; original artwork by masteirdixy; see `LICENSE-ASSETS.md` |
| Upstream notices and original shader in `aurora-notices/` | Preserve their original file-specific terms and attribution |

The unchanged 3080×4064 original atlas has SHA256
`06cd49d8d53e5855e90d657cb6aa65d1a9d08954374dce0158ef5f846e990c00`.
Source: https://modrinth.com/resourcepack/notvisuals/version/uoGrpe0e
Upstream archive:
https://cdn.modrinth.com/data/UC7ALdpG/versions/uoGrpe0e/NotVisuals_26.3_v8.zip
Credit: original Aurora Sky artwork and shader contribution, masteirdixy;
NotVisuals adaptations, NotVisuals contributors; weather-controlled renderer and
integration, Barkan. The renderer changes are described in `ATTRIBUTION.md`.

The full editable mod source, original atlas, shaders, build files, and all these
notices are embedded at `aurora-source/barkan-aurora-client-sources.zip` and also
included alongside the launcher bundle. Source code and encoded/copied artwork
keep the same respective file scopes inside that archive.
