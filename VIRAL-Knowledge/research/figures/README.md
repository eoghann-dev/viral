# Figures

This folder contains the canonical Mermaid.js source for every figure in the VIRAL thesis. Each figure file includes the figure title, figure type, a Mermaid code block, a plain-text description, the thesis caption, and the chapter or section where the figure is cited.

## Figure Index

| Figure | File | Type | Target chapter / section |
|---|---|---|---|
| Figure 1 | `fig01_ipo_conceptual_framework.md` | Diagram | Chapter 2, "The IPO Conceptual Framework"; Chapter 3, "ADDIE and Iterative Development Model" |
| Figure 2 | `fig02_addie_development_model.md` | Flowchart | Chapter 3, "ADDIE and Iterative Development Model"; Chapter 4, "Development Process and Iteration" |
| Figure 3 | `fig03_core_gameplay_loop.md` | Flowchart | Chapter 4, "Core Gameplay Loop" |
| Figure 4 | `fig04_claim_verification_state_machine.md` | State machine | Chapter 4, "Claim Verification State Machine" |
| Figure 5 | `fig05_1v1_front_page_duel_flow.md` | Flowchart | Chapter 4, "1v1 Front Page Duel" |
| Figure 6 | `fig06_scoring_breakdown.md` | Diagram | Chapter 4, "Scoring Rubric and Retraction Penalty" |
| Figure 7 | `fig07_team_roles_and_artifacts.md` | Diagram | Chapter 3, "ADDIE and Iterative Development Model"; `research/README.md` |
| Figure 8 | `fig08_screen_flow_diagram.md` | Flowchart | Chapter 4, "User Interface Design" |

## Rendering Notes

- Mermaid diagrams are stored as editable source so that design changes remain traceable during revision and defense preparation.
- Mermaid code blocks can be rendered to **PNG or SVG** for final manuscript inclusion using the Mermaid CLI (`mmdc`), the Mermaid Live Editor, or a Markdown viewer with Mermaid support. Extract the code block into a `.mmd` file for the CLI, or paste it directly into the Live Editor.
- Use **SVG** when the thesis template accepts vector graphics and when diagrams will be zoomed or printed; use **PNG at 300 dpi or higher** when the template requires raster images. Re-render after any change to the Mermaid source so that the manuscript figure and the source remain consistent.
- Every diagram must be checked for legibility at the manuscript's column width. If a diagram is too wide, simplify node labels or split it into panels rather than shrinking the font.
- When a figure is added or its target chapter changes, update both this index and the "Chapter and Section" field inside the figure file.
