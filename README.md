# Blockbench Pearl

**Blockbench Pearl** is a performance-focused fork of [Blockbench](https://www.blockbench.net) (`JannisX11/blockbench`) — a free and open-source model editor for low-poly models with pixel art textures — featuring selective Rust (`napi-rs`) acceleration, WebGL/3D culling, and $O(N)$ data-path optimizations while preserving full `.bbmodel` and plugin compatibility.

* **Downloads (Windows `.exe`, macOS `.dmg`/`.zip`, Linux `.AppImage`/`.deb`/`.rpm`):** [GitHub Releases](https://github.com/Phone3415/Blockbench-Pearl/releases/latest)
* **Web App:** [phone3415.github.io/Blockbench-Pearl](https://phone3415.github.io/Blockbench-Pearl/)
* **Upstream website:** [blockbench.net](https://www.blockbench.net)

![Interface](https://web.blockbench.net/content/front_page_app.png)

## Performance & Resource Benefits in Blockbench Pearl

### 3D Viewport & WebGL
* **On-demand rendering:** Skips redundant `WebGLRenderer` and `CSS3DRenderer` frames when the camera, animations, and scene are idle, cutting idle GPU/CPU usage to near zero.
* **Distance LOD & sub-pixel culling:** Automatically hides distant pixel-grid overlays (`< 24px`) and sub-pixel unselected meshes (`< 1.25px`) per camera using cached mesh scale and squared-distance checks.
* **Static cube draw-call batching:** On scenes with `200+` cubes, merges eligible static opaque cubes per material into unified `BufferGeometry` batches (debounced 250ms after edits to avoid slider hitches).
* **BVH raycasting (`three-mesh-bvh`):** Accelerates hover/click/paint raycasting on high-poly meshes (`128+` vertices) from $O(\text{triangles})$ to $O(\log N)$.
* **Lower GPU & CPU overhead:** Caps `devicePixelRatio` at `2`, caches static cube transforms (`matrixAutoUpdate = false`), coalesces hover `mousemove` raycasts to 1× per animation frame, and updates cube outlines/highlights in-place without array allocations.

### Model Open, Import & Outliner
* **Faster open & merge:** Eliminates duplicate `geometry`/`faces`/`uv` rebuild passes in `.bbmodel` `parse()` and `merge()`, skips intermediate `Outliner.root` splices via `_batch_loading`, and avoids per-group bone rebuilds during bulk load.
* **$O(N)$ selection, deletion & texture lookup:** Replaces $O(N \cdot S)$ / $O(N^2)$ array scans in `updateSelection()`, `unselectAllElements()`, shift-range select, `OutlinerNode.init()`, `Group.remove()`, and `Face.getTexture()` with `Set`/`WeakMap` lookups and single-pass array compaction.
* **Outliner layout/paint skipping:** Uses CSS `content-visibility: auto` on `.outliner_node` rows so offscreen tree items skip layout and paint.
* **Built-in occlusion filter:** Adds **`Filter > Cull Concealed Faces`** with an $O(1)$ AABB broad-phase to strip hidden interior cube faces and fully occluded cubes.

### Texturing, UV Packing & Memory Cleanup
* **Rust-accelerated UV packing:** Uses a verified native Rust (`napi-rs`) addon (`native/uv_packer/uv_packer.node`) in Electron (`21×` faster per call, `13×` end-to-end on 180-template workloads), with a fast `Uint32Array` bitset + `Int32Array` offset JS fallback (`12.3×` faster) for Web.
* **Zero-allocation UV & pixel loops:** Reuses `Float32Array` UV buffers on mesh UV drags, caches `tinycolor` RGB conversions, reuses pixel arrays in `Painter.scanCanvas()`, and caches stroke-scoped `ImageData` buffers to avoid GPU→CPU readback stalls.
* **VRAM & RAM disposal:** Properly disposes textures, shader materials, 2D canvas backing buffers, BVH trees, and helper geometries (`vertex_points`, `grid_box`, `pathLine`) when deleting elements or closing project tabs.

## Recommended Plugins

* **[Transparency Order](https://github.com/Phone3415/transparency-order)** — Use this instead of *Transparency Fix* when working with glass, liquids, or transparent shells.
  * **Why:** *Transparency Fix* can cause severe freezes on large models. **Transparency Order** caches texture scans per texture, batches all triggers into a single idle-debounced update, and uses an exact rotated-box containment test so large models stay fast without freezing.

## Contribution

[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.0-4baaaa.svg)](CODE_OF_CONDUCT.MD)

Check out the [Contribution Guidelines](CONTRIBUTING.md).

## Launching & Building Blockbench Pearl

### Prerequisites
* [Node.js](https://nodejs.org/) (v20+ recommended; CI uses v24)
* [Rust](https://rustup.rs/) (`cargo`) — optional, only needed if rebuilding `native/uv_packer/uv_packer.node`

### Setup Repository
```sh
npm install
```

### Run in Development
* **Electron app:** `npm run dev` (or `Ctrl + Shift + B` in VS Code)
* **Web app:** `npm run serve` (then open `http://localhost:3000`)

### Building from Source
* **TypeScript check:**
  ```sh
  npx tsc --noEmit
  ```
* **Build bundles only:**
  ```sh
  npm run build-electron   # Electron bundle -> dist/bundle.js
  npm run build-web        # Web bundle      -> dist/bundle.js
  ```
* **Rebuild native Rust UV packer (Windows):**
  ```sh
  cargo build --release --manifest-path native/uv_packer/Cargo.toml
  copy native\uv_packer\target\release\fa_uv_pack_core_packtemplates.dll native\uv_packer\uv_packer.node
  ```
* **Build Windows `.exe` (outputs to `dist-electron/`):**
  ```sh
  npm run build-exe                    # Portable .exe (includes native/uv_packer/uv_packer.node)
  node ./scripts/build_exe.mjs nsis    # NSIS installer .exe
  ```

### Automated GitHub CI/CD (`Release` Branch)
Every commit pushed to the `Release` branch automatically triggers [.github/workflows/build-release.yml](.github/workflows/build-release.yml), which:
1. Runs `npx tsc --noEmit` and builds the Web bundle (`dist/bundle.js`).
2. Compiles `native/uv_packer/uv_packer.node` for **Windows, macOS, and Linux**.
3. Packages **Windows** (portable `.exe` + NSIS installer `.exe`), **Apple macOS** (`.dmg` installer + `.zip` `.app` binary), and **Linux** (`.AppImage` binary + `.deb` / `.rpm` installers).

## Plugins

Blockbench supports Javascript-based plugins. Learn more about creating plugins on [https://www.blockbench.net/wiki/docs/plugin](https://www.blockbench.net/wiki/docs/plugin).

## License

* The Blockbench source-code is licensed under the GPL license version 3. See `LICENSE.MD`.
* Modifications to the source code can be made under the terms of that license.
* Blockbench plugins (external scripts) and themes (theme files to customize the design) that interact with the Blockbench API are an exception. Plugins and themes can be created and/or published as open source, proprietary or paid software.
* All assets created with Blockbench (models, textures, animations, screenshots etc.) are your own!
