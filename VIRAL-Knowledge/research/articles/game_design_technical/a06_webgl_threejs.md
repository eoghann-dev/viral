# a06 — Three.js and WebGL for Browser-Based 3D Rendering

**Cluster:** game_design_technical
**Working citation:** `[CITATION NEEDED: Three.js and WebGL documentation for browser-based 3D rendering — official documentation or standards specification — 2011–2024]`
**Status:** Placeholder — source not yet retrieved or verified

## Summary (150–250 words)

This note reserves a slot for the official Three.js documentation, the WebGL specification, or a technical report on rendering 3D scenes in a web browser. The needed sources should describe how WebGL exposes the computer's graphics hardware to a web page, how Three.js organizes scenes, cameras, lights, and materials on top of it, and how models made in Blender are loaded in the glTF format. They should also cover performance practices relevant to low-end PCs with integrated graphics: low polygon counts, flat-shaded or unlit materials, few lights, merged meshes, limiting the device pixel ratio, and pausing rendering when the 3D view is hidden behind interface screens. Browser support and fallback behavior when WebGL is unavailable should be documented. For VIRAL, the note should justify that a top-down, low-poly, flat-shaded newsroom can satisfy the approved "3D Game" scope while running acceptably in a browser on laboratory computers in Cavite, and should inform the low-graphics setting and the hardware tests recorded under validation criterion G6. Until the sources are retrieved, this summary describes the information needed and makes no recommendation.

## Relevance to VIRAL

The browser platform replaced the Unity URP desktop plan (see `docs/specs/decisions.md`, 2026-12-30). This note supports the technical justification for rendering the 3D newsroom with Three.js and for the low-end hardware target.

## Chapter / Section Supported

Chapter 4, "Art Direction and Visual Style" and "Technical Stack and Architecture"; `tables/tbl07_validation_criteria.md` (G6).

## Retrieval and Verification Notes

- [ ] Three.js documentation and WebGL specification retrieved and version-checked
- [ ] Performance guidance for low-end or integrated graphics retrieved
- [ ] Summary rewritten from the actual sources
