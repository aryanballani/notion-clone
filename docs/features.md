# Features

## Core: Conflict-Free Collaborative Editing

One workspace that avoids conflicts for multiple people accessing the same resource (e.g. text). Powered by WebSockets + CRDT with Hybrid Logical Clocks.

## Block Types

| Type | Details |
|------|---------|
| **Text** | Headings (H1/H2/H3) and body text, bold support |
| **Image** | Embedded images (S3 storage) |
| **Code** | Syntax-highlighted code blocks |
| **Todo** | Checkbox items |
| **Toggle** | Collapsible content |
| **Page** | Nested pages / page links |

Additional frontend types: bullet, numbered, quote, divider.

## Block Operations

- Add a new block (text, image, code, etc.)
- Remove a block
- Move blocks around (drag & drop, keyboard)
- Transform one block type to another
- Copy/paste blocks (not linked — independent copies)
- Multi-select and move/edit/delete
- Indent / outdent (nesting)
- Merge blocks (backspace at start)

## Stretch Goals

- Link pages with shortcut (`[[` or `/`)
- Video player with play/pause
- API integration for students
